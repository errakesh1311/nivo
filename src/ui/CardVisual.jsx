import { SKINS } from "../config.js";

export default function CardVisual({ card, onClick, children }) {
  const [a, b, ink] = SKINS[card.color] || SKINS.midnight;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className="ccard"
      style={{ "--cc1": a, "--cc2": b, "--cc-ink": ink }}
      onClick={onClick}
      aria-label={onClick ? `Open ${card.bank}${card.name ? " " + card.name : ""} card ending ${card.l4}` : undefined}
    >
      <div className="cc-top">
        <div>
          <div className="cc-bank">{card.bank}</div>
          <div className="cc-name">{card.name || "Credit card"}</div>
        </div>
        {card.demo && <span className="cc-tag">Sample</span>}
      </div>
      <div className="cc-mid">
        <div className="cc-chip" />
        <svg className="cc-wave" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M8.5 7.5a6.5 6.5 0 0 1 0 9" />
          <path d="M12 5a10 10 0 0 1 0 14" />
          <path d="M15.5 2.5a13.5 13.5 0 0 1 0 19" />
        </svg>
      </div>
      <div className="cc-bottom">
        <span className="cc-num num">•••• {card.l4}</span>
        <span className="cc-net">{card.net === "Other" ? "" : card.net}</span>
      </div>
      {children}
    </Tag>
  );
}
