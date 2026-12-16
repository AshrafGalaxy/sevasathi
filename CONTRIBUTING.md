# Contributing to SevaSathi

Thank you for contributing to SevaSathi!

## One-Time Local Setup

1. **Enable repository git hooks** (enforces the 50-character commit message rule):
   ```powershell
   git config core.hooksPath .githooks
   ```
2. **Backend setup**:
   ```powershell
   uv venv backend\.venv
   uv pip install -r backend\requirements.txt --python backend\.venv\Scripts\python.exe
   ```
3. **Frontend setup**:
   ```powershell
   cd frontend
   npm ci
   ```
4. **Run the demo**:
   ```powershell
   .\run-demo.ps1
   ```

## Standard Contribution Flow

1. Sync `main`:
   ```powershell
   git checkout main
   git pull origin main
   ```
2. Create a branch (`feat/...`, `fix/...`, `docs/...`, `chore/...`, `test/...`):
   ```powershell
   git checkout -b feat/short-description
   ```
3. Make changes, then verify:
   - Frontend: `cd frontend; npm run build`
   - Backend: run tests from `backend/`
4. Commit with a **simple, generalized message of 50 characters or fewer**:
   ```powershell
   git commit -m "Add unit tests for pendant payload parser"
   ```
5. Push and open a Pull Request into `main`:
   ```powershell
   git push -u origin feat/short-description
   ```
