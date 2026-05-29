# 🔌 REST API Reference

**Base URL**: `http://localhost:20001/pms/api/v1`  
**Response Format**: All endpoints return `{ success: boolean, message: string, data: T }`  
**Authentication**: JWT token in `Authorization: Bearer <token>` header (except `/auth/login`)

---

## 🔐 Authentication

### POST /auth/login
Login and receive JWT token.

**Request**:
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGc...",
    "user": { "id": 1, "username": "admin", "role": "ADMIN" }
  }
}
```

### POST /auth/me
Get current user profile.

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@payroll.com",
    "role": "ADMIN",
    "companyIds": ["COMPANY_001"]
  }
}
```

### POST /auth/logout
Logout (invalidate token).

**Response (200)**:
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 👥 Employees

### GET /employees
List all employees (filtered by role/company).

**Query Parameters**:
- `companyId` (optional): Filter by company
- `grade` (optional): Filter by grade

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "1001",
      "name": "John A",
      "grade": 1,
      "address": "Dhaka",
      "mobile": "01700000001",
      "bankAccount": {
        "type": "Current",
        "number": "1234567890",
        "balance": 5000,
        "bank": "Global Bank",
        "branch": "Main Branch"
      }
    }
  ]
}
```

### GET /employees/{id}
Get employee by ID.

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": "1001",
    "name": "John A",
    "grade": 1,
    "address": "Dhaka",
    "mobile": "01700000001",
    "bankAccount": { /* account details */ }
  }
}
```

### POST /employees
Create new employee.

**Request**:
```json
{
  "id": "1011",
  "name": "Jane Doe",
  "grade": 3,
  "address": "Sylhet",
  "mobile": "01700000011"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "Employee created successfully",
  "data": { /* created employee */ }
}
```

**Validation**:
- Employee ID: 4 digits, unique
- Grade: 1-6
- Grade distribution: Grade 1(1), 2(1), 3(2), 4(2), 5(2), 6(2)
- Mobile: Unique, valid format

### PUT /employees/{id}
Update employee.

**Request**: Same as POST (any fields)

**Response (200)**:
```json
{
  "success": true,
  "data": { /* updated employee */ }
}
```

### DELETE /employees/{id}
Delete employee.

**Response (200)**:
```json
{
  "success": true,
  "message": "Employee deleted successfully"
}
```

---

## 💰 Payroll

### POST /payroll/calculate
Calculate salaries for all employees.

**Request**:
```json
{
  "grade6Basic": 30000
}
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "1001",
      "name": "John A",
      "grade": 1,
      "basic": 50000,
      "hra": 10000,
      "medical": 7500,
      "gross": 67500
    }
  ]
}
```

**Formula**:
```
Basic = Grade6Base + (6 - EmployeeGrade) × 5,000
HRA = Basic × 20%
Medical = Basic × 15%
Gross = Basic + HRA + Medical
```

### POST /payroll/transfer
Transfer calculated salaries to employees.

**Request**:
```json
{
  "salaries": [
    { "employeeId": "1001", "amount": 67500 },
    { "employeeId": "1002", "amount": 62500 }
  ]
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Salaries transferred successfully",
  "data": {
    "totalTransferred": 130000,
    "failedCount": 0,
    "results": [
      { "employeeId": "1001", "status": "SUCCESS", "amount": 67500 }
    ]
  }
}
```

---

## 🏢 Company Account

### GET /companies/{id}
Get company account details.

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": "COMPANY_001",
    "name": "Primary Company",
    "balance": 500000,
    "account": {
      "number": "9876543210",
      "type": "Current",
      "bank": "Bank of Bangladesh",
      "branch": "Main"
    }
  }
}
```

### POST /company/topup
Top-up company account.

**Request**:
```json
{
  "amount": 100000,
  "description": "Monthly top-up"
}
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": "TXN_001",
    "amount": 100000,
    "type": "TOPUP",
    "status": "SUCCESS",
    "newBalance": 600000,
    "timestamp": "2025-05-29T10:30:00Z"
  }
}
```

### GET /company/transactions
Get transaction history.

**Query Parameters**:
- `limit` (default: 50): Number of records
- `offset` (default: 0): Pagination offset

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "TXN_001",
      "type": "TOPUP|TRANSFER|SALARY",
      "amount": 100000,
      "status": "SUCCESS|FAILED",
      "description": "Monthly top-up",
      "timestamp": "2025-05-29T10:30:00Z"
    }
  ]
}
```

---

## ⚠️ Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "message": "Error description",
  "data": null
}
```

**Common Status Codes**:
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Server Error

---

## 🔗 Integration Example (Angular Service)

```typescript
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class PayrollService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:20001/pms/api/v1';

  calculateSalaries(grade6Basic: number) {
    return this.http.post(`${this.baseUrl}/payroll/calculate`, { grade6Basic });
  }

  transferSalaries(salaries: any[]) {
    return this.http.post(`${this.baseUrl}/payroll/transfer`, { salaries });
  }
}
```

---

**Last Updated**: May 29, 2026
