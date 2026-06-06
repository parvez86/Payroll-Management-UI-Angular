import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import type { 
  APIResponse, 
  LoginRequest, 
  LoginResponse, 
  UserProfile,
  User,
  UserPreferences
} from '../models/api.types';
import { PreferencesService } from './preferences.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private preferencesService = inject(PreferencesService);

  login(credentials: LoginRequest): Observable<LoginResponse> {
    console.log('🚀 Making login request...');
    
    return this.http.post<any>(`${this.apiUrl}/auth/login`, credentials).pipe(
      switchMap(loginData => {
        console.log('📡 Raw login response:', loginData);
        
        // Store tokens
        if (typeof window !== 'undefined' && window.localStorage) {
          if (loginData.accessToken) {
            window.localStorage.setItem('accessToken', loginData.accessToken);
            console.log('✅ Access token stored');
          }
          
          if (loginData.refreshToken) {
            window.localStorage.setItem('refreshToken', loginData.refreshToken);
            console.log('✅ Refresh token stored');
          }
          
          if (loginData.expiresIn) {
            window.localStorage.setItem('tokenExpiration', loginData.expiresIn.toString());
          }
        }
        
        // Call /me to get user profile
        console.log('🔄 Calling /me...');
        return this.getCurrentUserProfile().pipe(
          switchMap(userProfile => {
            // Store user profile and all necessary data
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.setItem('userProfile', JSON.stringify(userProfile));
              window.localStorage.setItem('user', JSON.stringify(userProfile.user));
              window.localStorage.setItem('userRole', userProfile.user.role);
              // Store additional data for quick access
              const primaryCompanyId = userProfile.companyId || userProfile.companyIds?.[0];
              if (primaryCompanyId) {
                const id = typeof primaryCompanyId === 'string' ? primaryCompanyId : primaryCompanyId.companyId;
                window.localStorage.setItem('companyId', id);
              }
              if (userProfile.companyIds) window.localStorage.setItem('companyIds', JSON.stringify(userProfile.companyIds));
              if (userProfile.bizId) window.localStorage.setItem('bizId', userProfile.bizId);
              if (userProfile.account) window.localStorage.setItem('userAccount', JSON.stringify(userProfile.account));
            }
            console.log('✅ User stored:', userProfile.user, 'Companies:', userProfile.companyIds || [userProfile.companyId], 'BizId:', userProfile.bizId);
            
            // Now fetch preferences
            console.log('🔄 Fetching user preferences...');
            return this.preferencesService.getUserPreferences().pipe(
              map(preferences => {
                console.log('✅ Preferences loaded successfully:', {
                  scope: preferences.selectedScope,
                  selectedCompanyId: preferences.selectedCompanyId,
                  selectedCompanyName: preferences.selectedCompanyName,
                  theme: preferences.theme,
                  language: preferences.language
                });
                if (typeof window !== 'undefined' && window.localStorage) {
                  window.localStorage.setItem('userPreferences', JSON.stringify(preferences));
                  console.log('💾 Preferences stored in localStorage');
                  // Set selected company from preferences if available
                  if (preferences.selectedCompanyId) {
                    window.localStorage.setItem('selectedCompanyId', preferences.selectedCompanyId);
                    console.log('💾 Selected company stored in localStorage:', preferences.selectedCompanyId);
                  }
                }
                return {
                  token: loginData.accessToken,
                  refreshToken: loginData.refreshToken,
                  tokenType: loginData.tokenType || 'Bearer',
                  expiresIn: loginData.expiresIn || 3600,
                  user: userProfile.user
                };
              }),
              catchError(error => {
                console.error('⚠️ Failed to load preferences, continuing without them:', error);
                // Continue even if preferences fail to load - use defaults
                return of({
                  token: loginData.accessToken,
                  refreshToken: loginData.refreshToken,
                  tokenType: loginData.tokenType || 'Bearer',
                  expiresIn: loginData.expiresIn || 3600,
                  user: userProfile.user
                });
              })
            );
          }),
          catchError(error => {
            console.error('❌ /me failed:', error);
            this.clearAuthData();
            throw new Error('Failed to verify user credentials');
          })
        );
      }),
      catchError(error => {
        console.error('❌ Login failed:', error);
        throw error;
      })
    );
  }

  getCurrentUserProfile(): Observable<UserProfile> {
    return this.http.get<any>(
      `${this.apiUrl}/auth/me`
    ).pipe(
      map(response => {
        console.log('📡 /me response:', response);
        
        // Backend returns UserProfile directly with nested user object
        if (response.user && response.account) {
          // Direct UserProfile format
          return response;
        } else if (response.success && response.data) {
          // Wrapped format: { success, message, data: UserProfile }
          return response.data;
        }
        
        // Fallback: create UserProfile from response
        console.warn('⚠️ Unexpected /me response format, using fallback');
        return {
          user: {
            id: response.id || 'temp',
            username: response.username || 'admin',
            email: response.email || '',
            role: response.role || 'ADMIN'
          },
          account: {
            id: 'temp-account',
            currentBalance: 1000000,
            accountName: 'TechCorp Main Account',
            accountNumber: 'COMP001',
            accountType: 'COMPANY',
            branchName: 'Main Branch'
          },
          fullName: response.fullName || response.username || 'admin',
          companyId: response.companyId || 'temp'
        } as UserProfile;
      })
    );
  }

  getCurrentUser(): User | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      const user = window.localStorage.getItem('user');
      return user ? JSON.parse(user) : null;
    }
    return null;
  }

  logout(): Observable<void> {
    const accessToken = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('accessToken') : null;
    const refreshToken = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('refreshToken') : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }
    const body = {
      refreshToken: refreshToken ? `Bearer ${refreshToken}` : '',
      logoutFromAllDevices: false
    };
    return this.http.post<any>(`${this.apiUrl}/auth/logout`, body, { headers }).pipe(
      map((response: any) => {
        if (response && typeof response === 'object') {
          if (response.accessToken) localStorage.removeItem('accessToken');
          if (response.refreshToken) localStorage.removeItem('refreshToken');
        }
        this.clearAuthData();
      }),
      catchError((error) => {
        this.clearAuthData();
        return of(undefined);
      })
    );
  }

  clearAuthData(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      console.log('🧹 Clearing all authentication data');
      // Clear all auth-related keys
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      localStorage.removeItem('userProfile');
      localStorage.removeItem('userRole');
      localStorage.removeItem('tokenExpiration');
      localStorage.removeItem('tokenType');
      // Clear company and user-specific data
      localStorage.removeItem('companyId');
      localStorage.removeItem('companyIds');
      localStorage.removeItem('bizId');
      localStorage.removeItem('userAccount');
      localStorage.removeItem('selectedCompanyId');
      // Clear payroll-related data
      localStorage.removeItem('payrollBatchInfo');
      localStorage.removeItem('payrollBatchId');
      localStorage.removeItem('payrollBatchStatus');
      // Clear sessionStorage
      sessionStorage.removeItem('payrollBatchInfo');
      sessionStorage.removeItem('payrollBatchId');
      sessionStorage.removeItem('payrollBatchStatus');
      localStorage.removeItem('lastRoute');
      localStorage.removeItem('mockUser');
      // Call CompanySelectionService.clear() to prevent unwanted resets
      try {
        const companySelectionService = (window as any).ng && (window as any).ng.getInjector && (window as any).ng.getInjector().get && (window as any).ng.getInjector().get('CompanySelectionService');
        if (companySelectionService && typeof companySelectionService.clear === 'function') {
          companySelectionService.clear();
        }
      } catch (e) {
        // If not available, ignore
      }
      console.log('✅ All authentication, company, and payroll data cleared from storage');
    }
  }

  // Check if user session can be restored from localStorage
  canRestoreSession(): boolean {
    if (typeof window !== 'undefined' && window.localStorage) {
      const token = window.localStorage.getItem('accessToken');
      const userProfile = window.localStorage.getItem('userProfile');
      return !!(token && userProfile);
    }
    return false;
  }

  // Get stored user profile without API call
  getStoredUserProfile(): UserProfile | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      const profileStr = window.localStorage.getItem('userProfile');
      if (profileStr) {
        try {
          return JSON.parse(profileStr);
        } catch (e) {
          console.error('Failed to parse stored user profile:', e);
          return null;
        }
      }
    }
    return null;
  }

  isAuthenticated(): boolean {
    if (typeof window !== 'undefined' && window.localStorage) {
      return !!window.localStorage.getItem('accessToken');
    }
    return false;
  }

  getToken(): string | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem('accessToken');
    }
    return null;
  }

  refreshToken(): Observable<LoginResponse | null> {
    const refreshToken = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('refreshToken') : null;
    const body = { refreshToken: refreshToken ? `Bearer ${refreshToken}` : '' };
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    return this.http.post<any>(`${this.apiUrl}/auth/refresh`, body, { headers }).pipe(
      map((response: any) => {
        if (response && response.accessToken) {
          localStorage.setItem('accessToken', response.accessToken);
        }
        if (response && response.refreshToken) {
          localStorage.setItem('refreshToken', response.refreshToken);
        }
        if (response && response.expiresIn) {
          localStorage.setItem('tokenExpiration', response.expiresIn.toString());
        }
        return response;
      }),
      catchError((error) => {
        this.clearAuthData();
        return of(null);
      })
    );
  }
}
