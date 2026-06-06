import { Injectable, signal, computed, inject } from '@angular/core';
import { UserContextService } from './user-context.service';
import { PreferencesService } from './preferences.service';

/**
 * Global Company Selection Service
 * Manages the currently selected company for ADMIN users
 * All pages listen to this service for company context changes
 * Syncs with backend preferences
 */
@Injectable({
  providedIn: 'root'
})
export class CompanySelectionService {
  private userContext = inject(UserContextService);
  private preferencesService = inject(PreferencesService);
  
  // Currently selected company ID (empty string for all companies, or specific UUID)
  private selectedCompanyIdSignal = signal<string>('');
  
  // Public read-only access
  selectedCompanyId = this.selectedCompanyIdSignal.asReadonly();
  
  // Check if "All Companies" is selected
  isAllCompaniesSelected = computed(() => this.selectedCompanyIdSignal() === '');
  
  // Get company ID for API calls (undefined if empty/all, string if specific company)
  getCompanyIdForApi = computed(() => {
    const id = this.selectedCompanyIdSignal();
    return id === '' ? undefined : id;
  });
  
  companies = signal<any[]>([]);
  systemBalance = computed(() => this.companies().reduce((sum, c: any) => sum + (c.mainAccount?.currentBalance || 0), 0));
  
  /**
   * Set the selected company
   * Syncs with backend preferences
   * @param companyId - Company UUID or empty string for all companies
   */
  setSelectedCompany(companyId: string): void {
    const previousId = this.selectedCompanyIdSignal();
    this.selectedCompanyIdSignal.set(companyId);
    
    console.log('🏢 [COMPANY-SELECTION] Changed:', { from: previousId || 'All', to: companyId || 'All' });
    
    // Persist in localStorage for page reloads
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('selectedCompanyId', companyId);
      window.localStorage.setItem('selectedCompanyIdTimestamp', new Date().toISOString());
      console.log('💾 [COMPANY-SELECTION] Saved to localStorage:', companyId || 'All');
      // If 'All' is selected, remove primary company id
      if (!companyId) {
        window.localStorage.removeItem('primaryCompanyId');
      }
    }
    
    // Update UserContextService preferences (local state)
    const companyName = this.getCompanyNameForId(companyId);
    this.userContext.setSelectedCompany(
      companyId || null,
      companyName
    );
    console.log('👤 [COMPANY-SELECTION] Updated UserContext:', { companyId: companyId || null, companyName });
    
    // Save to backend preferences
    // PreferencesService.updateUserPreferences will merge with cached prefs to send all required fields
    console.log('🔄 [COMPANY-SELECTION] Syncing to backend (with all required fields: scope, company, theme, language)');
    this.preferencesService.saveCompanyPreference(
      companyId || null,
      companyName
    ).subscribe({
      next: (prefs) => {
        console.log('✅ [COMPANY-SELECTION] ✅ Backend sync complete:');
        console.log('   Stored scope:', prefs.selectedScope);
        console.log('   Stored company:', prefs.selectedCompanyId || '(All Companies)');
        console.log('   Stored theme:', prefs.theme);
        console.log('   Stored language:', prefs.language);
        console.log('   Updated at:', prefs.updatedAt);
      },
      error: (err) => {
        console.error('❌ [COMPANY-SELECTION] Backend sync failed:', err);
        console.error('   Status:', err.status, 'Message:', err.error?.message);
        console.warn('   ⚠️ Local state updated, but backend sync failed. Will retry on next action.');
      }
    });
  }
  
  /**
   * Get company name for a given company ID
   */
  private getCompanyNameForId(companyId: string): string | null {
    if (!companyId) return null;
    const companies = this.companies();
    const company = companies.find(c => c.id === companyId);
    return company?.name || null;
  }
  
  /**
   * Restore selected company from preferences (backend-synced)
   * Called during dashboard initialization
   */
  restoreFromPreferences(): void {
    const prefs = this.userContext.getPreferences();
    console.log('🏢 [RESTORE-PREFS] Starting restore...');
    console.log('   UserContext preferences:', prefs ? {
      scope: prefs.selectedScope,
      companyId: prefs.selectedCompanyId,
      companyName: prefs.selectedCompanyName,
      theme: prefs.theme,
      language: prefs.language
    } : 'null');
    
    if (prefs?.selectedCompanyId) {
      this.selectedCompanyIdSignal.set(prefs.selectedCompanyId);
      console.log('✅ [RESTORE-PREFS] Restored company selection:', prefs.selectedCompanyId, `(${prefs.selectedCompanyName})`);
    } else {
      this.selectedCompanyIdSignal.set('');
      console.log('ℹ️ [RESTORE-PREFS] No company preference found (scope: ' + (prefs?.selectedScope || 'unknown') + '), defaulting to All Companies');
    }
  }
  
  /**
   * Restore selected company from localStorage (for backward compatibility)
   */
  restoreFromStorage(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem('selectedCompanyId');
      if (stored) {
        this.selectedCompanyIdSignal.set(stored);
        console.log('🏢 Restored company selection from storage:', stored);
      }
    }
  }
  
  /**
   * Reset to "All Companies"
   */
  resetToAll(): void {
    this.setSelectedCompany('');
  }
  
  /**
   * Clear on logout
   */
  clear(): void {
    this.selectedCompanyIdSignal.set('');
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('selectedCompanyId');
    }
    console.log('🏢 Company selection cleared');
  }
}
