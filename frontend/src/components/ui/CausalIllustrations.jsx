export function HeroCausalDiagram() {
  return (
    <svg viewBox="0 0 520 340" className="w-full h-auto drop-shadow-xl" role="img" aria-label="Causal Inference Healthcare Analytics Illustration">
      <defs>
        <linearGradient id="navyTeal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#0d9488" />
        </linearGradient>
        <linearGradient id="tealSky" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <marker id="arrowTeal" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#14b8a6" />
        </marker>
        <marker id="arrowSky" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
        </marker>
        <marker id="arrowAmber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#f59e0b" />
        </marker>
      </defs>

      <rect x="10" y="10" width="500" height="320" rx="24" fill="url(#navyTeal)" />
      <circle cx="440" cy="60" r="90" fill="#14b8a6" opacity="0.12" />
      <circle cx="80" cy="290" r="70" fill="#38bdf8" opacity="0.1" />

      {/* Header bar */}
      <rect x="30" y="28" width="160" height="24" rx="12" fill="rgba(255,255,255,0.12)" />
      <circle cx="46" cy="40" r="5" fill="#2dd4bf" />
      <text x="58" y="44" fill="#e2e8f0" fontSize="10.5" fontWeight="600">
        DAG &bull; Causal Discovery
      </text>

      {/* Confounder Node */}
      <rect x="175" y="64" width="170" height="58" rx="14" fill="rgba(255,255,255,0.12)" stroke="#f59e0b" strokeWidth="1.5" />
      <text x="260" y="88" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">
        CONFOUNDERS (X)
      </text>
      <text x="260" y="106" textAnchor="middle" fill="#cbd5e1" fontSize="10">
        Age, Comorbidities, Baseline Labs
      </text>

      {/* Treatment Node */}
      <rect x="38" y="182" width="168" height="68" rx="14" fill="rgba(20,184,166,0.22)" stroke="#2dd4bf" strokeWidth="1.6" />
      <text x="122" y="208" textAnchor="middle" fill="#99f6e4" fontSize="11" fontWeight="700">
        TREATMENT (T)
      </text>
      <text x="122" y="226" textAnchor="middle" fill="#f8fafc" fontSize="10">
        Therapy vs. Standard Care
      </text>
      <text x="122" y="240" textAnchor="middle" fill="#5eead4" fontSize="9.5">
        e(X) = P(T=1 | X)
      </text>

      {/* Outcome Node */}
      <rect x="314" y="182" width="168" height="68" rx="14" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="1.6" />
      <text x="398" y="208" textAnchor="middle" fill="#bae6fd" fontSize="11" fontWeight="700">
        OUTCOME (Y)
      </text>
      <text x="398" y="226" textAnchor="middle" fill="#f8fafc" fontSize="10">
        Biomarker / Event Risk
      </text>
      <text x="398" y="240" textAnchor="middle" fill="#7dd3fc" fontSize="9.5">
        ATE = E[Y(1) − Y(0)]
      </text>

      {/* Arrows */}
      <path d="M 215 122 L 145 176" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5,4" markerEnd="url(#arrowAmber)" />
      <path d="M 305 122 L 375 176" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5,4" markerEnd="url(#arrowAmber)" />
      <path d="M 206 216 L 306 216" stroke="url(#tealSky)" strokeWidth="3" markerEnd="url(#arrowSky)" />

      {/* Causal Effect pill */}
      <rect x="215" y="192" width="90" height="20" rx="10" fill="#0f172a" stroke="#2dd4bf" strokeWidth="1" />
      <text x="260" y="205" textAnchor="middle" fill="#2dd4bf" fontSize="9.5" fontWeight="700">
        Causal Effect τ
      </text>

      {/* Bottom Metric Strip */}
      <rect x="38" y="274" width="444" height="38" rx="10" fill="rgba(15,23,42,0.65)" stroke="rgba(255,255,255,0.14)" />
      <text x="56" y="297" fill="#94a3b8" fontSize="10">
        PSM &bull; IPTW &bull; Doubly Robust AIPW &bull; DiD &bull; Causal Forest
      </text>
      <text x="466" y="297" textAnchor="end" fill="#2dd4bf" fontSize="10.5" fontWeight="700">
        |SMD| &lt; 0.10 Balance
      </text>
    </svg>
  );
}

export function ConfoundingDagInteractive({ adjusted = false }) {
  return (
    <svg viewBox="0 0 460 230" className="w-full h-auto" role="img" aria-label="Interactive Confounding DAG">
      <defs>
        <marker id="dagArrowRed" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#f43f5e" />
        </marker>
        <marker id="dagArrowTeal" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#0d9488" />
        </marker>
      </defs>

      <rect x="145" y="14" width="170" height="50" rx="12" className="fill-amber-50 dark:fill-amber-950/50 stroke-amber-500" strokeWidth="1.5" />
      <text x="230" y="36" textAnchor="middle" className="fill-amber-800 dark:fill-amber-300" fontSize="12" fontWeight="700">
        Confounder (X)
      </text>
      <text x="230" y="52" textAnchor="middle" className="fill-amber-700 dark:fill-amber-400" fontSize="10">
        {adjusted ? 'Blocked via Conditioning / Weighting' : 'Creates Spurious Backdoor Path'}
      </text>

      <rect x="20" y="150" width="145" height="54" rx="12" className="fill-teal-50 dark:fill-teal-950/60 stroke-teal-600" strokeWidth="1.5" />
      <text x="92" y="174" textAnchor="middle" className="fill-teal-900 dark:fill-teal-200" fontSize="12" fontWeight="700">
        Treatment (T)
      </text>
      <text x="92" y="191" textAnchor="middle" className="fill-teal-700 dark:fill-teal-400" fontSize="10">
        Medication / Policy
      </text>

      <rect x="295" y="150" width="145" height="54" rx="12" className="fill-sky-50 dark:fill-sky-950/60 stroke-sky-600" strokeWidth="1.5" />
      <text x="367" y="174" textAnchor="middle" className="fill-sky-900 dark:fill-sky-200" fontSize="12" fontWeight="700">
        Outcome (Y)
      </text>
      <text x="367" y="191" textAnchor="middle" className="fill-sky-700 dark:fill-sky-400" fontSize="10">
        Clinical Endpoint
      </text>

      {/* Backdoor arrows */}
      <line
        x1="185"
        y1="64"
        x2="110"
        y2="144"
        stroke={adjusted ? '#94a3b8' : '#f43f5e'}
        strokeWidth="2"
        strokeDasharray={adjusted ? '4,4' : undefined}
        markerEnd={adjusted ? undefined : 'url(#dagArrowRed)'}
      />
      <line
        x1="275"
        y1="64"
        x2="350"
        y2="144"
        stroke={adjusted ? '#94a3b8' : '#f43f5e'}
        strokeWidth="2"
        strokeDasharray={adjusted ? '4,4' : undefined}
        markerEnd={adjusted ? undefined : 'url(#dagArrowRed)'}
      />

      {adjusted && (
        <>
          <line x1="138" y1="95" x2="158" y2="112" stroke="#0d9488" strokeWidth="2.5" />
          <line x1="158" y1="95" x2="138" y2="112" stroke="#0d9488" strokeWidth="2.5" />
          <line x1="302" y1="95" x2="322" y2="112" stroke="#0d9488" strokeWidth="2.5" />
          <line x1="322" y1="95" x2="302" y2="112" stroke="#0d9488" strokeWidth="2.5" />
        </>
      )}

      {/* Direct causal effect */}
      <line x1="168" y1="177" x2="288" y2="177" stroke="#0d9488" strokeWidth="3" markerEnd="url(#dagArrowTeal)" />
      <text x="230" y="168" textAnchor="middle" className="fill-teal-700 dark:fill-teal-300" fontSize="11" fontWeight="700">
        True Causal Effect
      </text>
    </svg>
  );
}
