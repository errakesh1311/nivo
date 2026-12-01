import { SKINS } from "../config.js";

export default function CardVisual({ card, small, onClick, children }) {
  const [a, b, ink] = SKINS[card.color] || SKINS.indigo;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className={"ccard" + (small ? " sm" : "")}
      style={{ "--cc1": a, "--cc2": b, "--cc-ink": ink, border: 0, textAlign: "left", width: "100%", font: "inherit" }}
      onClick={onClick}
      aria-label={onClick ? `Open ${card.bank}${card.name ? " " + card.name : ""} card ending ${card.l4}` : undefined}
    >
      <div className="cc-top">
        <div>
          <div className="cc-bank">{card.bank}</div>
          <div className="cc-name">{card.name || "Credit card"}</div>
        </div>
        {card.demo && (
          <span className="pill" style={{ background: "rgb(255 255 255 / .22)", color: "inherit" }}>
            Sample
          </span>
        )}
      </div>
      <div className="cc-chip" />
      <div className="cc-bottom">
        <span className="cc-num num">•••• {card.l4}</span>
        <span className="cc-net">{card.net === "Other" ? "" : card.net}</span>
      </div>
      {children}
    </Tag>
  );
}
