# CI/CD Setup Guide

**Quick Start**: Everything you need to get started  
**Read Time**: 10 minutes  
**Last Updated**: April 13, 2026

---

## 🚀 What This Is

Your project has automated CI/CD using GitHub Actions for both React and Angular frontends, compatible with parallel Jenkins backend builds.

---

## ✅ What Runs Automatically

### When you push code to `main` or `develop`:

**React Frontend**
- ESLint code quality checks
- TypeScript validation
- Production build
- Build artifacts uploaded
- PR status notifications

**Angular Frontend**
- Linting enforcement
- TypeScript validation
- Production build
- Optional unit tests
- Build artifacts uploaded
- PR status notifications

**Full Stack Checks**
- Documentation validation
- npm security audit
- Pipeline status summary

**Total Time**: ~2-3 minutes ✅

---

## 📖 Getting Started

### Step 1: Just Push Code
```bash
git push origin develop
```

### Step 2: Watch It Work
1. Go to GitHub repo → **Actions** tab
2. See workflow running
3. Check status in 2-3 minutes

### Step 3: See Results
- **On Push**: Artifacts uploaded automatically
- **On PR**: PR gets status checks + comments
- **On Failure**: PR comment explains error

**That's it!** Everything else is automatic. ✅

---

## 🔐 GitHub Secrets (For Deployment)

**No secrets needed for CI/CD to work.**

Optional (if deploying):
1. Go to GitHub → Settings → Secrets and variables → Actions
2. Add optional secrets:

```
VITE_API_URL=http://localhost:20001/pms/api/v1
STAGING_DEPLOY_ENDPOINT=<your-staging-server>
PRODUCTION_DEPLOY_ENDPOINT=<your-prod-server>
```

---

## 🚀 Deploying Builds

### View Build Artifacts
1. Go to GitHub → Actions → Workflow run
2. Scroll to "Artifacts"
3. Download `.zip` file
4. Extract and deploy

### Auto-Deploy (Optional)
Edit `.github/workflows/react-frontend.yml` or `angular-frontend.yml`:

Uncomment deployment steps and add your deployment script.

---

## 📊 Build Outputs

### React Frontend
```
Location: payroll-frontend/dist/
Files: Optimized production build
Size: ~500KB gzipped
```

### Angular Frontend
```
Location: payroll-angular/dist/payroll-angular/browser/
Files: Optimized production build
Size: ~400KB gzipped
```

---

## ⚙️ Configuration

### Change Trigger Branches
Edit `.github/workflows/react-frontend.yml` line 6:
```yaml
on:
  push:
    branches:
      - main
      - develop  # Add or remove branches here
```

### Change Node.js Version
Edit line 16:
```yaml
node-version: [20.x]  # Change 20 to 18 or 22 if needed
```

### Skip Artifact Upload on Failure
Edit line with `Upload build artifacts`:
```yaml
- name: Upload build artifacts
  if: success()  # Only upload successful builds
```

---

## 🧪 Testing Locally First

### Before Pushing, Test Locally
```bash
cd payroll-frontend

# React
npm install
npm run lint
npm run build:prod

# Angular
npm install
npm run lint
npm run build
```

If these pass locally, they'll pass in CI/CD.

---

## 🐛 Quick Troubleshooting

### Build Failed?
1. Check error in workflow log
2. Fix locally: `npm install` → `npm run build`
3. Push fix → CI/CD re-runs automatically

### PR Not Getting Checks?
1. Verify push was to `develop` or `main`
2. Verify you modified `payroll-frontend/` or `payroll-angular/`
3. Refresh GitHub page

### Artifacts Not Uploaded?
1. Build must succeed first
2. Check "Upload build artifacts" step in logs
3. Artifacts stored 7 days, then auto-deleted

### Can't Find Workflow Logs?
GitHub → Actions → Click workflow name → Click run number

---

## 🔄 Parallel Builds with Jenkins

Your UI workflows work perfectly with backend Jenkins builds in parallel.

**See**: `JENKINS-GITHUB-INTEGRATION.md` (when backend ready)

---

## 📚 Need More Info?

| Topic | Document |
|-------|----------|
| Complete Architecture | CI-CD-GUIDE.md |
| Issues & Solutions | TROUBLESHOOTING.md |
| Performance Optimization | OPTIMIZE.md |
| Jenkins Setup | JENKINS-GITHUB-INTEGRATION.md |

---

## ✅ Checklist

- [x] Code pushed
- [x] GitHub Actions triggered automatically
- [x] Workflows run in parallel
- [x] Get PR status checks
- [x] Download build artifacts
- [x] Deploy when ready

**You're all set!** 🎉

---

## 💡 Pro Tips

1. **Skip CI**: Add `[skip ci]` to commit message to skip workflows
2. **View History**: GitHub Actions → Click any past run to see logs
3. **Branch Protection**: Settings → Branches → Require status checks
4. **Notifications**: GitHub → Settings → Notifications (get alerts)
5. **Re-run Failed**: In workflow run: "Re-run failed jobs" button

---

**Next**: Push code and watch workflows run! 🚀

