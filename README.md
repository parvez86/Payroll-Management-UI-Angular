# 💼 Payroll Management System - Angular Frontend

**Version**: 1.0.0  
**Tech Stack**: Angular 21, TypeScript, RxJS  
**Backend API**: Spring Boot 3.5.6 at `http://localhost:20001/pms/api/v1`

---

## 🎯 Overview

A comprehensive Angular web application for calculating and managing employee salaries with grade-based salary calculations, batch processing, and role-based access control (RBAC).

**Features**:
- ✅ Grade-based salary calculation (6 grades)
- ✅ Employee management (CRUD operations)
- ✅ Payroll processing with batch transfers
- ✅ Company account management with top-up functionality
- ✅ JWT authentication with token refresh
- ✅ Role-based access control (Admin, Employer, Employee)
- ✅ Real-time balance tracking
- ✅ Insufficient funds detection with auto-top-up

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm 11.6+

### Installation & Development

```bash
# Install dependencies
npm install

# Start development server
npm start
# Application runs on http://localhost:4200

# Build for production
npm run build

# Watch mode (for development)
npm run watch
```

### Quick Login
```
Username: admin
Password: admin123
```

---

## 📂 Project Structure

```
Payroll-Management-UI-Angular/
├── src/
│   ├── app/
│   │   ├── components/          # Reusable components
│   │   │   ├── auth/            # Login component
│   │   │   ├── dashboard/       # Main dashboard
│   │   │   ├── employee/        # Employee management (list, form)
│   │   │   ├── payroll/         # Payroll processing
│   │   │   ├── company/         # Company account management
│   │   │   └── shared/          # Toast, Loading spinner
│   │   ├── services/            # API services
│   │   ├── guards/              # Auth guards
│   │   ├── interceptors/        # HTTP interceptors (JWT)
│   │   ├── models/              # TypeScript types
│   │   ├── app.routes.ts        # Route configuration
│   │   └── app.ts               # Root component
│   ├── main.ts                  # Application entry point
│   ├── styles.css               # Global styles
│   └── index.html
├── public/                      # Static assets
├── angular.json                 # Angular CLI config
├── tsconfig.json               # TypeScript config
├── package.json                # Dependencies
└── README.md                   # This file
```

- **Frontend Developer**: React + TypeScript implementation
- **Backend Developer**: Spring Boot + Java implementation
- **Full-Stack Integration**: API connection and deployment

---

**🎯 Assignment Status: 95% Complete - Ready for Production Integration**