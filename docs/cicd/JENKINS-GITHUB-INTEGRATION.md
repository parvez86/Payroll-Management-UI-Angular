# Jenkins & GitHub Actions Integration Guide

**Purpose**: Coordinate UI (GitHub Actions) and Backend (Jenkins) CI/CD pipelines  
**Target Audience**: DevOps, Platform Engineers  
**Status**: Ready for Implementation  

---

## 🏗️ Architecture Overview

```
GitHub Repository (pushes)
    ↓
┌─────────────────────────────────────┐
│ GitHub Actions (UI/Frontend)        │
│ - React build                       │
│ - Angular build                     │
│ - Documentation checks              │
│ - ~2-3 minutes                      │
└──────────┬──────────────────────────┘
           ↓
      (Webhook trigger)
           ↓
┌─────────────────────────────────────┐
│ Jenkins (Backend)                   │
│ - Maven build                       │
│ - JUnit tests                       │
│ - Docker image build                │
│ - ~5-10 minutes                     │
└──────────┬──────────────────────────┘
           ↓
     (Both complete)
           ↓
┌─────────────────────────────────────┐
│ Deployment (Staged or Automated)    │
│ - artifact orchestration            │
│ - integration verification          │
│ - deployment to staging/prod        │
└─────────────────────────────────────┘
```

---

## 📋 Integration Checklist

### Step 1: Jenkins Webhook Setup
- [ ] Install GitHub plugin in Jenkins
- [ ] Add GitHub server configuration
- [ ] Get GitHub Personal Access Token
- [ ] Configure Jenkins webhook URL
- [ ] Test webhook connectivity

### Step 2: GitHub Configuration
- [ ] Add Jenkins webhook to repo
- [ ] Configure required status checks
- [ ] Add Jenkins token to secrets (if needed)
- [ ] Test webhook delivery

### Step 3: Workflow Synchronization
- [ ] Align branch strategies (main/develop)
- [ ] Add build identification
- [ ] Configure artifact sharing
- [ ] Setup failure notifications

### Step 4: Deployment Coordination
- [ ] Create deployment job in Jenkins
- [ ] Wait for GitHub Actions completion
- [ ] Collect artifacts from both systems
- [ ] Deploy combined package

### Step 5: Testing & Validation
- [ ] Test with a test push
- [ ] Verify both pipelines trigger
- [ ] Verify artifacts are available
- [ ] Verify notifications work

---

## 🔧 Jenkins Configuration

### Part 1: GitHub Server Configuration

**In Jenkins → Manage Jenkins → System Configuration**

```groovy
GitHub:
  Base URL: https://github.com
  API endpoint: https://api.github.com
  Credentials: <GitHub Personal Access Token>
  Manage hooks: ✓ Checked
```

---

### Part 2: GitHub Webhook on Payroll Repo

**In GitHub Repo → Settings → Webhooks**

```
Payload URL: https://your-jenkins-instance/github-webhook/
Content type: application/json
Events: Push events, Pull request events
Trigger: ✓ Active
SSL verified: ✓
```

---

### Part 3: Jenkins Pipeline Job Configuration

**Declarative Pipeline Example**

```groovy
pipeline {
    agent any
    
    options {
        buildDiscarder(logRotator(numToKeepStr: '30'))
        timestamps()
        disableConcurrentBuilds()
    }
    
    triggers {
        githubPush()  // Triggered by GitHub webhook
    }
    
    stages {
        stage('Checkout') {
            steps {
                checkout(
                    [
                        $class: 'GitSCM',
                        branches: [[name: '*/main', '*/develop']],
                        userRemoteConfigs: [[url: 'https://github.com/YOUR_ORG/Payroll-Management-UI.git']]
                    ]
                )
            }
        }
        
        stage('Wait for GitHub Actions') {
            steps {
                script {
                    echo "⏳ Waiting for GitHub Actions to complete..."
                    
                    // Check GitHub Actions status
                    timeout(time: 10, unit: 'MINUTES') {
                        waitForGitHubCheck()
                    }
                }
            }
        }
        
        stage('Build Backend') {
            steps {
                dir('payroll-backend') {
                    sh 'mvn clean install -DskipTests'
                }
            }
        }
        
        stage('Run Tests') {
            steps {
                dir('payroll-backend') {
                    sh 'mvn test'
                }
            }
        }
        
        stage('Build Docker Image') {
            steps {
                script {
                    sh 'docker build -t payroll-backend:${BUILD_NUMBER} .'
                    sh 'docker tag payroll-backend:${BUILD_NUMBER} payroll-backend:latest'
                }
            }
        }
        
        stage('Download Frontend Artifacts') {
            steps {
                script {
                    echo "📦 Downloading frontend build artifacts from GitHub Actions..."
                    // Download artifacts using GitHub API
                    downloadGitHubArtifacts(
                        owner: 'YOUR_ORG',
                        repo: 'Payroll-Management-UI',
                        workflowId: 'react-frontend.yml',
                        artifactName: 'react-frontend-build-*'
                    )
                }
            }
        }
        
        stage('Code Quality') {
            parallel {
                stage('SonarQube Backend') {
                    steps {
                        sh 'mvn sonar:sonar'
                    }
                }
                stage('SonarQube Frontend') {
                    steps {
                        echo "Frontend quality checked in GitHub Actions"
                    }
                }
            }
        }
        
        stage('Deploy to Staging') {
            when {
                branch 'develop'
            }
            steps {
                script {
                    echo "🚀 Deploying to staging..."
                    sh './scripts/deploy-staging.sh'
                }
            }
        }
        
        stage('Deploy to Production') {
            when {
                branch 'main'
            }
            steps {
                input message: '⏸️ Ready to deploy to production?', ok: 'Deploy'
                script {
                    echo "🚀 Deploying to production..."
                    sh './scripts/deploy-production.sh'
                }
            }
        }
    }
    
    post {
        always {
            junit testResults: 'target/surefire-reports/*.xml', allowEmptyResults: true
            archive artifacts: 'payroll-backend/dist/**/*.jar', allowEmptyArchive: true
        }
        success {
            slackSend(
                color: 'good',
                message: "✅ Backend Build Success: ${env.JOB_NAME} (${env.BUILD_NUMBER})"
            )
            //githubNotify(status: 'SUCCESS', description: 'Backend build successful')
        }
        failure {
            slackSend(
                color: 'danger',
                message: "❌ Backend Build Failed: ${env.JOB_NAME} (${env.BUILD_NUMBER})"
            )
            //githubNotify(status: 'FAILURE', description: 'Backend build failed')
        }
    }
}
```

---

## 🔌 GitHub + Jenkins Communication

### Option 1: Webhook Flow (Recommended)

**Jenkins → GitHub**

```groovy
@NonCPS
def notifyGitHub(String status, String description) {
    build(
        job: 'GitHub-Status-Update',
        parameters: [
            string(name: 'REPO', value: 'Payroll-Management-UI'),
            string(name: 'COMMIT', value: env.GIT_COMMIT),
            string(name: 'STATUS', value: status),
            string(name: 'DESCRIPTION', value: description)
        ]
    )
}
```

---

### Option 2: Direct API Calls

```groovy
def updateGitHubStatus(String state, String context, String description) {
    withCredentials([string(credentialsId: 'github-token', variable: 'GITHUB_TOKEN')]) {
        sh '''
            curl -X POST \
              -H "Authorization: token ${GITHUB_TOKEN}" \
              -H "Accept: application/vnd.github.v3+json" \
              https://api.github.com/repos/YOUR_ORG/Payroll-Management-UI/statuses/${GIT_COMMIT} \
              -d "{
                \"state\": \"${state}\",
                \"context\": \"jenkins/${context}\",
                \"description\": \"${description}\",
                \"target_url\": \"${BUILD_URL}\"
              }"
        '''
    }
}
```

---

## 📊 Comparison: Parallel vs Sequential

### ❌ Sequential (Old Way)
```
Push → GitHub Actions (3 min) → Jenkins (10 min) → Deploy (2 min)
Total: 15 minutes
```

### ✅ Parallel (New Way)
```
Push → GitHub Actions (3 min) ┐
   ↓ (Webhook)                ├→ Deploy when both complete
   Jenkins (10 min) ───────────┘
Total: ~10 minutes (faster!)
```

---

## 🔐 Security Considerations

### GitHub Personal Access Token

**Scope Required**:
- `repo` - Full control of private repositories
- `admin:repo_hook` - Full control of repository hooks

**Generate Token**:
1. GitHub → Settings → Developer settings → Personal access tokens
2. Generate new token
3. Copy token
4. Add to Jenkins credentials

**Store Securely**:
- ✅ Jenkins Credentials Manager
- ✅ GitHub Secrets
- ❌ Environment variables in repos
- ❌ Plain text files

---

### Jenkins Security

**Recommended Setup**:
```
Jenkins Instance:
├── Behind VPN or firewall
├── HTTPS enabled
├── Strong authentication
├── Audit logging enabled
├── Build logs cleaned of secrets
└── Webhook secret configured
```

**Webhook Secret** (In GitHub webhook settings):
- Generate random secret
- Add to Jenkins job configuration
- GitHub sends X-Hub-Signature header
- Jenkins validates signature

---

## 📦 Artifact Management

### GitHub Actions Artifacts

**Current Setup**:
- 7-day retention
- Uploaded after successful build
- Available via GitHub Actions UI

**To Access via Jenkins**:
```groovy
stage('Download React Artifacts') {
    steps {
        script {
            sh '''
                curl -H "Authorization: token ${GITHUB_TOKEN}" \
                  https://api.github.com/repos/YOUR_ORG/Payroll-Management-UI/actions/artifacts \
                  | jq -r '.artifacts[0].url' \
                  | xargs curl -L -o react-build.zip
                unzip react-build.zip
            '''
        }
    }
}
```

### Jenkins Artifacts

**Configure in Jenkins**:
```groovy
artifacts: 'payroll-backend/target/*.jar',
archive: true
```

**Accessible via**:
- Jenkins UI: Job → Last Successful Build → Artifacts
- Jenkins API: `/job/{job}/lastSuccessfulBuild/artifact/{path}`
- Artifact Repository: Nexus/Artifactory

---

## 🔄 Integration Flow Examples

### Example 1: Feature Branch Workflow

```
Developer pushes to feature/new-feature
    ↓
GitHub Actions runs:
  ├─ React build ✅
  ├─ Angular build ✅
  └─ Docs check ✅
    ↓
Jenkins waits for GitHub Actions:
  ├─ Checks run status
  ├─ Waits for success
  └─ Proceeds to build
    ↓
Jenkins runs:
  ├─ Backend build ✅
  ├─ Tests ✅
  └─ Code quality ✅
    ↓
Both pass → Ready for PR review
```

---

### Example 2: Main Branch Deployment

```
Developer merges to main
    ↓
GitHub Actions:
  ├─ Build ✅
  ├─ Push to artifact store
  └─ Notify Jenkins
    ↓
Jenkins:
  ├─ Wait for GitHub Actions
  ├─ Build backend
  ├─ Build Docker image
  ├─ Push to registry
  └─ Trigger deployment job
    ↓
Deployment:
  ├─ Approval required
  ├─ Pull images
  ├─ Deploy frontend
  ├─ Deploy backend
  └─ Run smoke tests
```

---

## 🧪 Testing the Integration

### Test 1: Webhook Delivery

**In GitHub Repo → Settings → Webhooks**:
1. Click webhook
2. Scroll to "Recent Deliveries"
3. Click latest delivery
4. Verify `Response` shows success (200)

### Test 2: Pipeline Trigger

**Step by step**:
1. Make a commit to `develop` branch
2. Watch GitHub Actions start (1-2 seconds)
3. Check Jenkins for triggered job (refreshes every 30s)
4. Both should complete in ~10 minutes total

### Test 3: Artifact Access

**From Jenkins**:
1. Job runs successfully
2. Go to "Artifacts" section
3. Should show both backend JAR and frontend build

### Test 4: Status Checks

**In Pull Request**:
1. See "Checks" tab
2. Should show both GitHub Actions and Jenkins status
3. Both must pass before merge (if configured)

---

## 📈 Monitoring & Metrics

### Dashboard Queries

**GitHub Actions**:
```
Show all recent builds
Filter: branch = main OR develop
Status: ✅ passed, ❌ failed
```

**Jenkins**:
```
Monitor build queue
View job history
Track stage durations
```

### Combined Metrics

| Metric | Target | How to Monitor |
|--------|--------|---|
| Total time | <12 min | Jenkins log timestamps |
| GitHub Actions | <3 min | GitHub Actions UI |
| Jenkins | <10 min | Jenkins console |
| Deployment | <5 min | Deployment logs |
| Success rate | >98% | Dashboard reports |

---

## 🚨 Troubleshooting

### Problem: Jenkins Not Triggered

**Symptoms**: GitHub Actions passes, Jenkins doesn't start

**Diagnosis**:
```
1. Check webhook in GitHub: Settings → Webhooks
2. View recent deliveries
3. Check response code (should be 200)
4. Check Jenkins logs
```

**Solutions**:
- [ ] Verify webhook URL is correct
- [ ] Verify Jenkins is accessible from internet
- [ ] Check Jenkins firewall rules
- [ ] Verify GitHub token is valid
- [ ] Check Jenkins job trigger configuration

---

### Problem: Artifacts Not Found

**Symptoms**: Jenkins can't download GitHub artifacts

**Diagnosis**:
```
1. Check GitHub Actions completed successfully
2. Verify artifacts uploaded
3. Check GitHub API access
4. Verify token has correct permissions
```

**Solutions**:
- [ ] Ensure GitHub Actions job uploads artifacts
- [ ] Verify artifact retention not expired
- [ ] Check GitHub token scope
- [ ] Test curl command manually

---

### Problem: Slow Trigger

**Symptoms**: Jenkins triggers 5+ minutes after push

**Diagnosis**:
```
1. Check GitHub webhook poll frequency
2. Monitor Jenkins job queue
3. Check if other jobs running
```

**Solutions**:
- [ ] GitHub Actions pushes within seconds
- [ ] Jenkins may queue if busy
- [ ] Consider setting job priority
- [ ] Disable concurrent builds if conflicting

---

### Problem: Duplicate Builds

**Symptoms**: Jobs running multiple times

**Diagnosis**:
```
1. Check both webhook AND polling enabled
2. Check for multiple job triggers
```

**Solutions**:
- [ ] Disable polling if using webhooks
- [ ] Configure only one trigger
- [ ] Use `skipCI` in commit message if needed

---

## ✅ Implementation Checklist

### Week 1: Setup
- [ ] Jenkins GitHub plugin installed and configured
- [ ] GitHub webhook added to repo
- [ ] Jenkins job created and tested
- [ ] First test push completed successfully

### Week 2: Configuration
- [ ] Status checks configured in Jenkins
- [ ] Artifact downloads working
- [ ] Notifications configured (Slack/email)
- [ ] Team trained on process

### Week 3: Optimization
- [ ] Build times optimized
- [ ] Cache configured
- [ ] Parallel jobs verified
- [ ] Monitoring dashboards created

### Week 4: Production Ready
- [ ] All tests passing consistently
- [ ] Deployment automated
- [ ] Rollback procedure documented
- [ ] Team confident with process

---

## 📞 Support Resources

### Jenkins Documentation
- [GitHub Plugin](https://plugins.jenkins.io/github/)
- [GitHub Branch Source Plugin](https://plugins.jenkins.io/github-branch-source/)
- [Webhooks Guide](https://plugins.jenkins.io/github/#webhook-configuration)

### GitHub Documentation
- [Webhooks](https://docs.github.com/en/developers/webhooks-and-events/webhooks)
- [Actions](https://docs.github.com/en/actions)
- [Status Checks](https://docs.github.com/en/rest/reference/checks)

### Tools
- Jenkins Webhook Debugger
- GitHub Webhook Tester
- cURL for API testing

---

## 🎯 Expected Outcomes

After implementing this integration:

✅ **Automatic triggers**: Push → Both pipelines start automatically  
✅ **Parallel execution**: Save 5+ minutes vs sequential  
✅ **Unified visibility**: Status checks visible in GitHub  
✅ **Coordinated deployments**: Both artifacts deployed together  
✅ **Better feedback**: Developers know all checks instantly  
✅ **Reduced manual work**: Less context switching  

---

## 📋 Quick Reference

### Key URLs
```
GitHub Webhook URL: https://your-jenkins/github-webhook/
Jenkins Status URL: https://your-jenkins/
GitHub API: https://api.github.com/repos/{owner}/{repo}
```

### Key Files
```
Jenkins Config: /var/jenkins_home/jobs/{job-name}/config.xml
GitHub Webhooks: Repo → Settings → Webhooks
GitHub Secrets: Repo → Settings → Secrets and variables
```

### Key Commands
```bash
# Test webhook
curl -X POST https://your-jenkins/github-webhook/

# Check Jenkins queue
curl https://your-jenkins/queue/api/json

# Trigger Jenkins job manually
curl -X POST https://your-jenkins/job/{job-name}/build
```

---

**Status**: Ready for Implementation  
**Difficulty**: Medium  
**Time to Setup**: 1-2 hours  
**Maintenance**: ~30 min/month  

