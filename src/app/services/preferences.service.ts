import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import type { UserPreferences, UpdatePreferencesRequest } from '../models/api.types';
import { of } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PreferencesService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  
  // Cache current preferences to enable partial updates
  private currentPreferences = signal<UserPreferences>({
    userId: '',
    selectedScope: 'GLOBAL',
    selectedCompanyId: null,
    selectedCompanyName: null,
    theme: 'LIGHT',
    language: 'en',
    updatedAt: new Date().toISOString()
  });

  /**
   * Get user preferences from backend
   */
  getUserPreferences(): Observable<UserPreferences> {
    return this.http.get<any>(`${this.apiUrl}/auth/user/preferences`).pipe(
      map(response => {
        console.log('📋 User preferences loaded:', response);
        // Accept both wrapped { success, data } and direct response
        if (response.success && response.data) {
          return response.data as UserPreferences;
        }
        if (response.userId) {
          return response as UserPreferences;
        }
        throw new Error('Invalid preferences response');
      }),
      tap(prefs => {
        // Cache the loaded preferences
        this.currentPreferences.set(prefs);
      }),
      catchError(error => {
        console.error('❌ Failed to load preferences:', error);
        // Return default preferences on error
        const defaults = {
          userId: '',
          selectedScope: 'GLOBAL',
          selectedCompanyId: null,
          selectedCompanyName: null,
          theme: 'LIGHT',
          language: 'en',
          updatedAt: new Date().toISOString()
        } as UserPreferences;
        this.currentPreferences.set(defaults);
        return of(defaults);
      })
    );
  }

  /**
   * Update user preferences on backend
   * IMPORTANT: Backend requires ALL fields (selectedScope, selectedCompanyId, theme, language)
   * This method merges partial updates with current preferences
   */
  updateUserPreferences(partialPreferences: UpdatePreferencesRequest): Observable<UserPreferences> {
    const current = this.currentPreferences();
    
    // Determine the scope based on whether we're updating company selection
    let selectedScope = partialPreferences.selectedScope ?? current.selectedScope;
    let selectedCompanyId = partialPreferences.selectedCompanyId ?? current.selectedCompanyId;
    
    // If company is being set, scope must be COMPANY
    if (partialPreferences.selectedCompanyId !== undefined) {
      selectedScope = partialPreferences.selectedCompanyId ? 'COMPANY' : 'GLOBAL';
      selectedCompanyId = partialPreferences.selectedCompanyId;
    }
    
    // Build complete request with all required fields
    const completeRequest = {
      selectedScope: selectedScope,
      selectedCompanyId: selectedCompanyId,
      selectedCompanyName: partialPreferences.selectedCompanyName ?? current.selectedCompanyName,
      theme: partialPreferences.theme ?? current.theme ?? 'LIGHT',
      language: partialPreferences.language ?? current.language ?? 'en'
    };
    
    console.log('🔄 Updating preferences with complete request:', completeRequest);
    
    return this.http.put<any>(`${this.apiUrl}/auth/user/preferences`, completeRequest).pipe(
      map(response => {
        console.log('✅ Preferences updated:', response);
        // Accept both wrapped { success, data } and direct response
        if (response.success && response.data) {
          return response.data as UserPreferences;
        }
        if (response.userId) {
          return response as UserPreferences;
        }
        throw new Error('Invalid preferences response');
      }),
      tap(prefs => {
        // Cache the updated preferences
        this.currentPreferences.set(prefs);
      }),
      catchError(error => {
        console.error('❌ Failed to update preferences:', error);
        throw error;
      })
    );
  }

  /**
   * Save theme preference
   * Always sends all required fields to backend
   */
  saveThemePreference(theme: 'LIGHT' | 'DARK'): Observable<UserPreferences> {
    return this.updateUserPreferences({ theme });
  }

  /**
   * Save language preference
   * Always sends all required fields to backend
   */
  saveLanguagePreference(language: string): Observable<UserPreferences> {
    return this.updateUserPreferences({ language });
  }

  /**
   * Save company selection preference
   * Always sends all required fields to backend
   */
  saveCompanyPreference(
    selectedCompanyId: string | null,
    selectedCompanyName?: string | null
  ): Observable<UserPreferences> {
    return this.updateUserPreferences({
      selectedCompanyId: selectedCompanyId,
      selectedCompanyName: selectedCompanyName || null
    });
  }

  /**
   * Get cached preferences (for immediate access without API call)
   */
  getCachedPreferences(): UserPreferences {
    return this.currentPreferences();
  }
}
