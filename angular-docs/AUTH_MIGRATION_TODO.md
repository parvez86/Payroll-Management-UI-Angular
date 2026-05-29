# 🔐 Security Enhancements - Roadmap

**Status**: 🟡 Planned for future sprints  
**Priority**: Medium  
**Estimated Effort**: 2-3 sprints

---

## 🎯 Goal

Enhance authentication and authorization to meet enterprise security standards with industry best practices for Angular.

---

## 📋 Action Items

### 1. HttpOnly Cookies for JWT (Production Security)
**Why**: localStorage is vulnerable to XSS attacks  
**Action**:
- [ ] Backend: Configure JWT response as HttpOnly cookie
- [ ] Frontend: Remove localStorage JWT usage
- [ ] Update `auth.interceptor.ts` to use HTTP cookies
- [ ] Update `AuthService` to remove manual token handling

**Code**: Backend sets `Set-Cookie: jwt=<token>; HttpOnly; Secure; SameSite=Strict`

---

### 2. APP_INITIALIZER for User Context
**Why**: Load user profile on app bootstrap, before any protected routes load  
**Action**:
- [ ] Create `user-context.initializer.ts`
- [ ] Configure `APP_INITIALIZER` in `app.config.ts`
- [ ] Load user profile on app startup
- [ ] Cache company/role data before routing

**Code**:
```typescript
// app.config.ts
{
  provide: APP_INITIALIZER,
  useFactory: (userContext: UserContextService) => () => userContext.loadUserProfile(),
  deps: [UserContextService],
  multi: true
}
```

---

### 3. Enhanced Token Refresh
**Why**: Handle token expiration gracefully with rotation  
**Action**:
- [ ] Intercept 401 responses in `auth.interceptor.ts`
- [ ] Call `/auth/refresh` endpoint automatically
- [ ] Update tokens in memory
- [ ] Implement token rotation (refresh on every use)
- [ ] Queue pending requests while refreshing

**Code**:
```typescript
// In auth.interceptor.ts
if (error.status === 401) {
  return this.authService.refreshToken().pipe(
    switchMap(() => next(req)),
    catchError(() => {
      this.authService.logout();
      this.router.navigate(['/login']);
      return throwError(() => error);
    })
  );
}
```

---

### 4. Permission Helpers in Templates
**Why**: Cleaner UI permission logic  
**Action**:
- [ ] Create permission helper methods in components
- [ ] Use computed signals for permission checks
- [ ] Avoid repetitive permission logic in templates

**Code**:
```typescript
// Before
@if (this.userContext.userRole() === 'ADMIN' || this.userContext.userRole() === 'EMPLOYER')

// After
@if (this.canManageEmployees())
```

---

### 5. Notification Service
**Why**: Replace console logs with user-facing error feedback  
**Action**:
- [ ] Create `notification.service.ts`
- [ ] Integrate with existing toast system
- [ ] Show API/auth errors to users
- [ ] Replace all console.error() with notifications

**Code**:
```typescript
this.notificationService.error('Login failed: Invalid credentials');
```

---

### 6. Automated Tests
**Why**: Ensure auth/permission logic doesn't break  
**Action**:
- [ ] Unit tests for `UserContextService` permissions
- [ ] Unit tests for `auth.guard.ts`
- [ ] E2E tests for login flow
- [ ] E2E tests for protected routes

**Tools**: Jasmine/Vitest + Cypress/Playwright

---

### 7. Accessibility Compliance
**Why**: Ensure compliance with WCAG 2.1 AA  
**Action**:
- [ ] Add `aria-disabled` to disabled UI elements
- [ ] Add proper ARIA roles
- [ ] Test keyboard navigation
- [ ] Test screen reader compatibility
- [ ] Add form validation feedback for accessibility

---

## 🔍 Security Checklist

- [ ] JWT not stored in localStorage (production)
- [ ] HttpOnly cookies enabled
- [ ] CORS properly configured
- [ ] CSRF tokens if needed
- [ ] Input validation on all forms
- [ ] Output encoding in templates
- [ ] Sensitive data not logged
- [ ] Error messages don't leak information
- [ ] Rate limiting on auth endpoints
- [ ] Password requirements enforced

---

## 📊 Implementation Priority

1. **Phase 1** (High Priority):
   - APP_INITIALIZER for user context
   - Enhanced token refresh
   - Automated tests for auth

2. **Phase 2** (Medium Priority):
   - HttpOnly cookies (requires backend changes)
   - Permission helpers in templates
   - Notification service

3. **Phase 3** (Lower Priority):
   - Accessibility improvements
   - Advanced CSRF protection
   - Security audit & penetration testing

---

## 📚 References

- [Angular Security Best Practices](https://angular.dev/guide/security)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)
- [Angular Testing Guide](https://angular.dev/guide/testing)

---

## 🎓 Team Notes

- Don't change auth until this roadmap is approved
- Coordinate with backend team on cookie/token changes
- Plan sprint for Phase 1 implementation
- Schedule security review before production
- Document any deviations from this plan

---

**Last Updated**: May 29, 2026  
**Status**: 🟡 Ready for planning

