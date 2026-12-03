# Causal Inference Methods for Estimating Treatment Effects in Observational Healthcare Data

A full-stack healthcare research and causal analytics platform built with **React + Vite + Tailwind CSS**, **Node.js + Express + MongoDB Atlas**, and a **Python FastAPI** statistical analysis microservice.

---

## Project Structure

```text
P-1/
├── frontend/                  # React 18, Vite, Tailwind CSS v4, Framer Motion, Recharts, Lucide
│   ├── src/
│   │   ├── components/ui/     # StatTooltip, LoadingSkeleton, SVG Causal Illustrations, ProtectedRoute
│   │   ├── context/           # AuthContext, ThemeContext (Light/Dark), ToastContext
│   │   ├── layouts/           # PublicLayout (Navbar + Footer), AppLayout (Collapsible Sidebar)
│   │   ├── pages/             # Home, About, Methodology, Resources, Auth (OTP), Dashboard, Datasets, Analysis, Visualizations, Profile, Admin
│   │   └── services/          # Axios API client
├── backend/                   # Node.js + Express REST API + Mongoose (MongoDB Atlas)
│   ├── config/                # MongoDB Atlas connector
│   ├── controllers/           # Auth (OTP), Datasets, Analysis, Users, Admin, Public
│   ├── middleware/            # JWT auth, RBAC, Multer file upload, Rate limiter, Error handler
│   ├── models/                # users, datasets, analyses, otp_verifications, activity_logs, research_resources, system_settings
│   ├── routes/                # Organized REST endpoints
│   ├── sample_data/           # Synthetic cardiovascular & diabetes healthcare cohorts
│   ├── scripts/               # One-time super-admin bootstrap script
│   ├── services/              # Nodemailer Gmail SMTP service, Python microservice client, XLSX/CSV parser
│   └── server.js
├── analysis-service/          # Python FastAPI statistical microservice
│   ├── preprocessing/         # CSV/Excel loader, missingness profiler, variable encoding
│   ├── estimators/            # Propensity score logistic model & SMD covariate balance
│   ├── causal_methods/        # PSM, IPTW, Regression Adjustment, Doubly Robust (AIPW), DiD, Causal Forest
│   ├── reports/               # PDF (ReportLab) and CSV report generator
│   └── main.py
└── .env.example               # Environment configuration template
```

---

## Implemented Causal Inference Methods

1. **Propensity Score Matching (PSM)**: Nearest-neighbor matching on $\text{logit}(e(X))$ with configurable caliper and matching ratio; computes ATT and bidirectional ATE.
2. **Inverse Probability of Treatment Weighting (IPTW)**: Stabilized/unstabilized Hajek weights, optional quantile trimming, Effective Sample Size (ESS), and bootstrap SEs.
3. **Regression Adjustment (G-Computation)**: Separate treated/control OLS or Binomial GLM models with empirical marginal standardization and bootstrap inference.
4. **Doubly Robust Estimation (AIPW)**: K-fold cross-fitted Augmented Inverse Probability Weighting with Efficient Influence Function (EIF) standard errors.
5. **Difference-in-Differences (DiD)**: Pre/Post group interaction regression with cluster-robust (by Patient ID) or HC3 standard errors and parallel trends diagnostics.
6. **Causal Forests (Orthogonal R-Learner)**: Cross-fitted Random Forest residualization estimating CATE distributions and top effect-modifying clinical features.

---

## Setup & Installation

### 1. Prerequisites
- **Node.js** >= 20
- **Python** >= 3.11
- **MongoDB Atlas** cluster (`healthcare_causal_inference` database)
- **Gmail App Password** for `singhaman16079@gmail.com` (for real OTP emails)

### 2. Configure Environment Variables

Copy `.env.example` to `backend/.env` and fill in your secrets:

```bash
cp .env.example backend/.env
```

Key variables in `backend/.env`:
- `MONGODB_URI`: MongoDB Atlas connection string for database `healthcare_causal_inference`
- `JWT_SECRET`: Strong random secret for signing JWT tokens
- `SMTP_USER`: `singhaman16079@gmail.com`
- `SMTP_APP_PASSWORD`: 16-character Google App Password (never commit this!)
- `ADMIN_EMAIL`: `singhaman16079@gmail.com`
- `ADMIN_BOOTSTRAP_PASSWORD`: Initial password for the one-time admin bootstrap

Optional frontend config (`frontend/.env`):
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install Dependencies

**Python Analysis Microservice:**
```bash
cd analysis-service
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
```

**Backend API:**
```bash
cd backend
npm install
```

**Frontend App:**
```bash
cd frontend
npm install
```

### 4. Bootstrap Initial Super Administrator (One-Time)

Normal registration always assigns `role: "user"`. To create the initial super administrator configured in `ADMIN_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`:

```bash
cd backend
npm run bootstrap-admin
```

*(Note: `server.js` also runs this one-time check safely on startup if no admin account exists yet.)*

---

## Running the Application (3 Terminals)

1. **Start Python Analysis Service** (`http://127.0.0.1:8000`):
   ```bash
   cd analysis-service
   .venv\Scripts\python.exe main.py
   ```

2. **Start Node.js Backend** (`http://localhost:5000`):
   ```bash
   cd backend
   npm run dev
   ```

3. **Start React Frontend** (`http://localhost:5173`):
   ```bash
   cd frontend
   npm run dev
   ```

---

## Sample Synthetic Healthcare Datasets

Two deterministic synthetic datasets are included for demonstration (located in `backend/sample_data/` and loadable in one click from the **Healthcare Datasets** page):
- `synthetic_statin_cardiovascular_cohort.csv` (600 patients, confounding by indication, `statin_therapy` -> `ldl_reduction_mg_dl` / `cv_event_1yr`)
- `synthetic_diabetes_care_did_cohort.csv` (480 pre/post observations across 240 patients for Difference-in-Differences `clinic_program` x `post_period` -> `hba1c_level`)

> **Disclaimer:** All sample data is synthetic. This academic platform is designed for de-identified and synthetic observational data and does not claim HIPAA certification.
