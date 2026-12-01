import PropTypes from "prop-types";

const StatCard = ({ title, value, subtitle, icon, accent = "primary" }) => {
  return (
    <div className="card" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          {title}
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6, color: "var(--text-primary)" }}>
          {value ?? "—"}
        </div>
        {subtitle && (
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            {subtitle}
          </div>
        )}
      </div>
      {icon && (
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: `var(--${accent === "primary" ? "primary-soft" : "bg-hover"})`,
            color: accent === "primary" ? "var(--primary-color)" : `var(--${accent}-color)`,
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
      )}
    </div>
  );
};

StatCard.propTypes = {
  title: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  subtitle: PropTypes.node,
  icon: PropTypes.node,
  accent: PropTypes.string,
};

export default StatCard;
