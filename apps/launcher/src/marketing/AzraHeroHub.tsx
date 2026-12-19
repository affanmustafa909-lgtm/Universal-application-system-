const NODES = [
  { label: "POS", icon: "pos" },
  { label: "Kitchen", icon: "kitchen" },
  { label: "QR ordering", icon: "qr" },
  { label: "Menu", icon: "menu" },
  { label: "Delivery", icon: "delivery" },
  { label: "Reservations", icon: "reservations" },
  { label: "Inventory", icon: "inventory" },
  { label: "Accounts", icon: "accounts" },
  { label: "HR", icon: "hr" },
  { label: "Reports", icon: "reports" },
  { label: "AI Camera", icon: "camera" },
  { label: "Multi-branch", icon: "branch" },
  { label: "AI assist", icon: "assist" },
] as const;

function NodeIcon({ name }: { name: (typeof NODES)[number]["icon"] }): JSX.Element {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "pos":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M8 7h8M8 11h8M8 15h5" />
        </svg>
      );
    case "kitchen":
      return (
        <svg {...common}>
          <path d="M5 10h14v9H5z" />
          <path d="M8 10V6M12 10V5M16 10V6" />
        </svg>
      );
    case "qr":
      return (
        <svg {...common}>
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
          <path d="M14 14h2v2h-2zM18 14h2v6h-6v-2" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M5 5h14v14H5z" />
          <path d="M8 9h8M8 12h8M8 15h5" />
        </svg>
      );
    case "delivery":
      return (
        <svg {...common}>
          <path d="M3 7h11v10H3z" />
          <path d="M14 10h4l3 3v4h-7" />
          <circle cx="7" cy="18" r="1.6" />
          <circle cx="17" cy="18" r="1.6" />
        </svg>
      );
    case "reservations":
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
    case "inventory":
      return (
        <svg {...common}>
          <path d="M4 8l8-4 8 4-8 4-8-4z" />
          <path d="M4 8v8l8 4 8-4V8" />
        </svg>
      );
    case "accounts":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M3 10h18M8 14h3" />
        </svg>
      );
    case "hr":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="2.4" />
          <circle cx="16" cy="9" r="2" />
          <path d="M4.5 18c.6-3 2.4-4.5 4.5-4.5S13 15 13.5 18" />
          <path d="M14 18c.4-2 1.6-3.2 3.2-3.2 1.5 0 2.6 1 3 3.2" />
        </svg>
      );
    case "reports":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="M8 15v-4M12 15V8M16 15v-6" />
        </svg>
      );
    case "camera":
      return (
        <svg {...common}>
          <path d="M4 8h4l2-2h4l2 2h4v11H4z" />
          <circle cx="12" cy="13" r="3.2" />
        </svg>
      );
    case "assist":
      return (
        <svg {...common}>
          <path d="M5 6h14v9H9l-4 3V6z" />
          <path d="M9 10h6M9 13h4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </svg>
      );
  }
}

export function AzraHeroHub(): JSX.Element {
  return (
    <figure className="azra-hub" aria-label="Azra OS connects POS, kitchen, QR ordering, inventory, accounts, HR, AI, and AI assistance">
      <div className="azra-hub-stage">
        <svg className="azra-hub-lines" viewBox="0 0 640 640" aria-hidden="true">
          {NODES.map((node, index) => {
            const angle = (index / NODES.length) * Math.PI * 2 - Math.PI / 2;
            const x = 320 + Math.cos(angle) * 196;
            const y = 320 + Math.sin(angle) * 196;
            return (
              <line
                key={node.label}
                x1="320"
                y1="320"
                x2={x}
                y2={y}
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="5 7"
              />
            );
          })}
        </svg>

        <div className="azra-hub-core">
          <svg className="azra-hub-wave" viewBox="0 0 220 220" aria-hidden="true">
            {Array.from({ length: 90 }, (_, i) => {
              const t = i / 89;
              const x = 18 + t * 184;
              const y = 110 + Math.sin(t * Math.PI * 2.2) * 46;
              return <circle key={i} cx={x} cy={y} r="1.5" />;
            })}
          </svg>
          <img src="/azra-brand/azra-icon.png" alt="" />
          <strong>
            AZRA <span>AI</span>
          </strong>
        </div>

        {NODES.map((node, index) => {
          const angle = (index / NODES.length) * Math.PI * 2 - Math.PI / 2;
          const x = 50 + Math.cos(angle) * 34;
          const y = 50 + Math.sin(angle) * 34;
          const side =
            Math.sin(angle) < -0.72
              ? "top"
              : Math.sin(angle) > 0.72
                ? "bottom"
                : Math.cos(angle) >= 0
                  ? "right"
                  : "left";
          return (
            <div
              key={node.label}
              className={`azra-hub-node azra-hub-node-${side}`}
              style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${index * 0.18}s` }}
            >
              <span className="azra-hub-icon">
                <NodeIcon name={node.icon} />
              </span>
              <span className="azra-hub-label">{node.label}</span>
            </div>
          );
        })}

        <span className="azra-hub-chip azra-hub-chip-top">KOT sent</span>
        <span className="azra-hub-chip azra-hub-chip-side">Order ready</span>
      </div>
    </figure>
  );
}
