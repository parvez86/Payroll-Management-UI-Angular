import { Component, signal, computed, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { EmployeeService } from '../../services/employee.service';
import { CompanyService } from '../../services/company.service';
import { UserContextService } from '../../services/user-context.service';
import { CompanySelectionService } from '../../services/company-selection.service';
import { formatCurrency } from '../../simulator/salary-calculator';
import { ToastMessageComponent } from '../shared/toast-message.component';
import { LoadingSpinnerComponent } from '../shared/loading-spinner.component';
import type { Employee, UserProfile } from '../../models/api.types';
import type { Signal } from '@angular/core';

@Component({
selector: 'app-dashboard',
standalone: true,
imports: [CommonModule, FormsModule, RouterModule, ToastMessageComponent, LoadingSpinnerComponent],
changeDetection: ChangeDetectionStrategy.OnPush,
templateUrl: './dashboard.component.html',
styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  // Signals and services
  loading = signal<boolean>(false);
  message = signal<string>('');
  userProfile = signal<UserProfile | null>(null);
  employees = signal<Employee[]>([]);
  companiesLoaded = signal<boolean>(false);  // Track when companies are ready
  authService = inject(AuthService);
  employeeService = inject(EmployeeService);
  companyService = inject(CompanyService);
  router = inject(Router);
  userContext = inject(UserContextService);
  companySelection = inject(CompanySelectionService);

  // Use companies from CompanySelectionService (loaded from API), not from user context
  companies = computed(() => this.companySelection.companies());
  isAdminOrEmployer = computed(() => this.userContext.isAdmin() || this.userContext.isEmployer());
  isEmployee = computed(() => this.userContext.isEmployee());
  isAdmin = computed(() => this.userContext.isAdmin());
  isEmployer = computed(() => this.userContext.isEmployer());
  balanceLabel: Signal<string> = computed(() => {
    const selectedId = this.companySelection?.selectedCompanyId();
    if (!selectedId) return 'System Balance';
    return 'Company Balance';
  });
  balanceTooltip = computed(() => this.userContext.getBalanceTooltip());
  employeeBalance: Signal<number> = computed(() => {
    const profile = this.userProfile();
    if (profile && profile.account && typeof profile.account.currentBalance === 'number') {
      return profile.account.currentBalance;
    }
    return 0;
  });

  ngOnInit() {
    if (this.authService?.isAuthenticated() && window.localStorage.getItem('userProfile')) {
      // Load user profile from localStorage (already cached from login)
      const profileStr = typeof window !== 'undefined' ? window.localStorage.getItem('userProfile') : null;
      if (profileStr) {
        try {
          const profile = JSON.parse(profileStr);
          this.userProfile?.set(profile);
          this.userContext?.refreshProfile();
        } catch (e) {
          console.error('Failed to parse profile:', e);
        }
      }
      
      // STEP 1: Load preferences from backend FIRST
      // This ensures PreferencesService has fresh cached values
      console.log('[DASHBOARD] Step 1: Loading user preferences from backend');
      this.userContext.preferencesService?.getUserPreferences().subscribe({
        next: (prefs) => {
          console.log('[DASHBOARD] ✅ Preferences loaded from backend:', { scope: prefs.selectedScope, company: prefs.selectedCompanyId, theme: prefs.theme, language: prefs.language });
          this.userContext?.updatePreferences(prefs);
          
          // STEP 2: Load companies
          console.log('[DASHBOARD] Step 2: Loading companies');
          this.companyService?.getAllCompanies().subscribe({
            next: (companies: any[]) => {
              console.log('[DASHBOARD] ✅ Companies loaded:', companies.length, 'items');
              if (!Array.isArray(companies)) companies = [];
              this.companySelection?.companies.set(companies);
              this.companiesLoaded.set(true);
              
              // STEP 3: Initialize company selection (now with fresh prefs + companies in memory)
              console.log('[DASHBOARD] Step 3: Initializing company selection');
              this.initializeCompanySelection();
              
              // STEP 4: Load initial data
              console.log('[DASHBOARD] Step 4: Loading initial data');
              this.loadInitialData();
            },
            error: (error: any) => {
              console.error('[DASHBOARD] Failed to load companies:', error);
              this.companiesLoaded.set(true);
              this.initializeCompanySelection();
              this.loadInitialData();
            }
          });
        },
        error: (error: any) => {
          console.warn('[DASHBOARD] Failed to load preferences, continuing with defaults:', error);
          // Continue anyway - will use cached defaults
          this.companyService?.getAllCompanies().subscribe({
            next: (companies: any[]) => {
              console.log('[DASHBOARD] ✅ Companies loaded:', companies.length, 'items');
              if (!Array.isArray(companies)) companies = [];
              this.companySelection?.companies.set(companies);
              this.companiesLoaded.set(true);
              this.initializeCompanySelection();
              this.loadInitialData();
            },
            error: (companyError: any) => {
              console.error('[DASHBOARD] Failed to load companies:', companyError);
              this.companiesLoaded.set(true);
              this.initializeCompanySelection();
              this.loadInitialData();
            }
          });
        }
      });
      
      // Restore last visited route
      this.restoreRouteState();
    } else {
      this.router?.navigate(['/login']);
    }
    
    this.router?.events?.subscribe(() => {
      this.saveRouteState();
    });
  }

  private saveRouteState() {
    if (typeof window !== 'undefined' && this.authService?.isAuthenticated()) {
      window.localStorage.setItem('lastRoute', this.router?.url ?? '');
    }
  }

  private restoreRouteState() {
    if (typeof window !== 'undefined') {
      const lastRoute = window.localStorage.getItem('lastRoute');
      if (lastRoute && lastRoute.startsWith('/dashboard')) {
        this.router?.navigate([lastRoute]);
      }
    }
  }

  onCompanyChange(companyId: string) {
    this.companySelection?.setSelectedCompany(companyId);
    // No navigation, only context update
  }

  initializeCompanySelection() {
    // Called AFTER companies are loaded, so we can validate against actual company IDs
    const accessToken = typeof window !== 'undefined' ? window.localStorage.getItem('accessToken') : null;
    if (!accessToken) {
      console.warn('[DASHBOARD-INIT] No access token, skipping initialization');
      return;
    }
    
    console.log('[DASHBOARD-INIT] Starting company selection init...');
    
    // STEP 1: Ensure preferences are fully loaded from userContext
    const userPrefs = this.userContext?.getPreferences();
    console.log('[DASHBOARD-INIT] UserContext preferences:', userPrefs);
    
    // STEP 2: Try to restore from preferences first (backend-synced)
    this.companySelection?.restoreFromPreferences();
    let selectedCompanyId = this.companySelection?.selectedCompanyId();
    
    console.log('[DASHBOARD-INIT] After restoreFromPreferences:', selectedCompanyId);
    console.log('[DASHBOARD-INIT] Preferences scope:', userPrefs?.selectedScope, 'Company ID in prefs:', userPrefs?.selectedCompanyId);
    
    // STEP 3: If no preference is set, initialize with primary company
    if (!selectedCompanyId) {
      const primaryCompanyId = this.userContext?.companyId();
      console.log('[DASHBOARD-INIT] No preference selected, checking primary company:', primaryCompanyId);
      
      if (primaryCompanyId) {
        // Verify this company actually exists in the loaded companies array
        const companies = this.companySelection?.companies() || [];
        const companyExists = companies.some((c: any) => c.id === primaryCompanyId);
        
        console.log('[DASHBOARD-INIT] Primary company exists in array?', companyExists, 'Companies count:', companies.length);
        if (companies.length > 0) {
          console.log('[DASHBOARD-INIT] Available companies:', companies.map((c: any) => ({ id: c.id, name: c.name })));
        }
        
        if (companyExists) {
          this.companySelection?.setSelectedCompany(primaryCompanyId);
          window.localStorage.setItem('companyId', primaryCompanyId);
          console.log('✅ [DASHBOARD-INIT] Set to primary company:', primaryCompanyId);
        } else {
          console.warn('⚠️ [DASHBOARD-INIT] Primary company NOT in loaded companies array. Using All Companies.');
          this.companySelection?.setSelectedCompany('');
          window.localStorage.removeItem('companyId');
        }
      } else {
        this.companySelection?.setSelectedCompany('');
        window.localStorage.removeItem('companyId');
        console.log('[DASHBOARD-INIT] No primary company found, set to All Companies');
      }
    } else {
      // STEP 4: Verify the restored company exists
      const companies = this.companySelection?.companies() || [];
      const companyExists = companies.some((c: any) => c.id === selectedCompanyId);
      
      console.log('[DASHBOARD-INIT] Restored company exists in array?', companyExists, 'Company ID:', selectedCompanyId, 'Companies count:', companies.length);
      if (companies.length > 0) {
        console.log('[DASHBOARD-INIT] Available companies:', companies.map((c: any) => ({ id: c.id, name: c.name })));
      }
      
      if (!companyExists) {
        console.warn('⚠️ [DASHBOARD-INIT] Restored company NOT in array. Resetting to All Companies.');
        this.companySelection?.setSelectedCompany('');
      }
    }
    
    console.log('[DASHBOARD-INIT] Final selectedCompanyId:', this.companySelection?.selectedCompanyId());
    console.log('[DASHBOARD-INIT] Final selectedScope:', this.companySelection?.selectedCompanyId() ? 'COMPANY' : 'GLOBAL');
    console.log('[DASHBOARD-INIT] Select element [value] will show:', this.companySelection?.selectedCompanyId() || '(empty - will show All)');
  }

  checkAuth() {
    if (typeof window !== 'undefined' && window.localStorage) {
      const accessToken = window.localStorage.getItem('accessToken');
      if (accessToken) {
        this.authService?.getCurrentUserProfile().subscribe({
          next: (profile: any) => {
            this.userProfile?.set(profile);
            window.localStorage.setItem('userProfile', JSON.stringify(profile));
            this.userContext?.refreshProfile();
            let primaryCompanyId: string | undefined;
            if (profile.companyId) {
              primaryCompanyId = profile.companyId;
            } else if (profile.companyIds && profile.companyIds.length > 0) {
              primaryCompanyId = profile.companyIds[0].companyId;
            }
            if (primaryCompanyId) {
              this.companySelection?.setSelectedCompany(primaryCompanyId);
              window.localStorage.setItem('companyId', primaryCompanyId);
            }
            if (profile.companyIds) {
              window.localStorage.setItem('companyIds', JSON.stringify(profile.companyIds));
            }
            if (profile.account?.currentBalance !== undefined) {
              // Remove: this.companySelection.systemBalance(profile.account.currentBalance);
            }
          },
          error: (error: any) => {
            this.authService?.clearAuthData();
            this.router?.navigate(['/login']);
          }
        });
      } else {
        this.router?.navigate(['/login']);
      }
    }
  }

  // DEPRECATED: Companies are now loaded in ngOnInit before initialization
  // Kept for reference, but ngOnInit handles this now
  loadAllCompaniesForNavbar() {
    console.warn('[DASHBOARD] loadAllCompaniesForNavbar() deprecated - companies loaded in ngOnInit()');
  }

  loadInitialData() {
    this.loading?.set(true);
    const companyId = this.companySelection?.selectedCompanyId() || this.userContext?.companyId() || '';
    this.employeeService?.getAll('ACTIVE', companyId, 0, 5).subscribe({
      next: (data: any) => {
        this.employees?.set(data);
        if (companyId && data.length > 0 && data[0].company) {
          this.loadCompanyData(companyId);
        }
        this.loading?.set(false);
      },
      error: (error: any) => {
        console.error('Failed to load employees:', error);
        this.message?.set('❌ Failed to load data. Please try again.');
        this.loading?.set(false);
        if (error.status === 401) {
          this.logout();
        }
      }
    });
  }

  loadCompanyData(id: string) {
    const role = this.userContext?.userRole();
    switch(role) {
      case 'ADMIN':
        // Already loaded in loadAllCompaniesForNavbar()
        break;
      case 'EMPLOYER':
        // Ensure company is in the companies list with fresh data
        this.companyService?.getCompany(id).subscribe({
          next: (company: any) => {
            const existingCompanies = this.companySelection?.companies() || [];
            const updatedCompanies = existingCompanies.map((c: any) => c.id === id ? company : c);
            if (!updatedCompanies.find((c: any) => c.id === id)) {
              updatedCompanies.push(company);
            }
            this.companySelection?.companies.set(updatedCompanies);
            console.log('✅ Company balance loaded for navbar');
          },
          error: (error: any) => {
            console.error('Failed to load company:', error);
            this.message?.set('⚠️ Failed to load company balance');
          }
        });
        break;
      case 'EMPLOYEE':
        const employeeId = this.userContext?.employeeId();
        const resolvedCompanyId = this.companySelection?.selectedCompanyId() || this.userContext?.companyId() || '';
        if (employeeId) {
          this.employeeService?.getById(employeeId, resolvedCompanyId).subscribe({
            next: (employee: any) => {
              if (employee.grade?.rank) {
                this.userContext?.setEmployeeGradeRank(employee.grade.rank);
              }
            },
            error: (error: any) => {
              console.error('Failed to load employee balance:', error);
              this.message?.set('⚠️ Failed to load your balance');
            }
          });
        }
        break;
    }
  }

  logout() {
    this.loading.set(true);
    this.authService.logout().subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/login']);
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(['/login']);
      }
    });
  }

  clearMessage() {
    this.message?.set('');
  }

  getHeaderBalanceLabel(): string {
    if (this.isEmployee()) return 'Employee Balance';
    if (this.companySelection?.selectedCompanyId()) return 'Company Balance';
    return 'System Balance';
  }

  getHeaderBalance(): string {
    if (this.isEmployee()) return this.formatCurrency(this.employeeBalance()).toLocaleString();
    return this.formatCurrency(this.getCurrentBalance());
  }
  formatCurrency(amount: number): string {
    return formatCurrency(amount);
  }

  getRoleDescription(): string {
    const selectedId = this.companySelection?.selectedCompanyId();
    const companies = this.companySelection?.companies() || [];
    const selectedCompany = companies.find((c: any) => c.id === selectedId);
    
    let companyContext = '';
    if (this.userContext?.isAdmin()) {
      if (selectedId) {
        companyContext = ` (Currently viewing: ${selectedCompany?.name || 'Unknown Company'})`;
      } else {
        companyContext = ' (Currently viewing: All Companies)';
      }
    }
    
    switch(this.userContext?.userRole()) {
      case 'ADMIN':
        return 'You have system-wide access to all companies and employees. Use the company selector to view specific company data.' + companyContext;
      case 'EMPLOYER':
        return 'You can manage your company employees and process payroll for your organization.' + companyContext;
      case 'EMPLOYEE':
        return 'You can view your salary information and manage your team members (downstream employees).' + companyContext;
      default:
        return '';
    }
  }

  getCurrentBalance(): number {
    const selectedId = this.companySelection?.selectedCompanyId();
    if (!selectedId) {
      return this.companySelection.systemBalance();
    }
    const company = this.companySelection.companies().find((c: any) => c.id === selectedId);
    console.log('💰 Looking for company:', selectedId, 'found:', company);
    return company?.mainAccount?.currentBalance ?? this.companySelection.systemBalance();
  }
}