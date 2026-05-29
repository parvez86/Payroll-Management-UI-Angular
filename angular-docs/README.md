# 📖 Angular Documentation

Helpful resources for developing with Angular 21 in this project.

## Quick Reference

| Document | Purpose |
|----------|---------|
| [ANGULAR_KNOWLEDGE_BASE.md](ANGULAR_KNOWLEDGE_BASE.md) | Technical analysis, best practices, strategic recommendations |
| [AUTH_MIGRATION_TODO.md](AUTH_MIGRATION_TODO.md) | Security enhancements roadmap (future work) |

## Key Takeaways

### Architecture Strengths ✅
- Modular components organized by domain (auth, employee, payroll, company, etc.)
- Modern Angular 21: signals, inject(), OnPush, native control flow, standalone components
- Centralized business logic (no duplication)
- Robust RBAC via UserContextService
- Real backend integration ready

### Development Standards
1. Use **signals** for state (never mutate(), use set()/update())
2. Use **inject()** for dependency injection (never constructor injection)
3. Use **OnPush** change detection on all components
4. Use native control flow (**@if**, **@for**, **@switch**)
5. Validate all API responses before using data
6. Keep methods at class level with proper closures

### Enforced Business Rules
- Salary calculations centralized (never duplicate logic)
- Grade distribution strictly validated (1:1, 2:1, 3:2, 4:2, 5:2, 6:2)
- Employee ID format enforced (4 digits, unique)
- JWT required for all protected endpoints

## Future Enhancement Roadmap

See [AUTH_MIGRATION_TODO.md](AUTH_MIGRATION_TODO.md) for planned security improvements:
- HttpOnly cookies for JWT (production)
- APP_INITIALIZER for user context preload
- Enhanced token refresh with rotation
- Permission helpers for templates
- Comprehensive test coverage

---

**Keep This Simple**: Check the main [docs/](../docs/) folder for API and status info. This folder focuses on Angular development patterns only.
