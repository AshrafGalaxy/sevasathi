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
4. Commit using **Conventional Commits** (`<type>: <summary>`, max 50 characters):
   - Types: `feat`, `fix`, `ui`, `docs`, `test`, `ci`, `chore`, `refactor`, `build`, `perf`
   ```powershell
   git commit -m "test: add pendant payload parser tests"
   ```
5. Push and open a Pull Request into `main`:
   ```powershell
   git push -u origin feat/short-description
   ```
