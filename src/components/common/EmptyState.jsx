import PropTypes from "prop-types";

const EmptyState = ({ title = "No records found", description, action }) => {
  return (
    <div
      className="card"
      style={{
        textAlign: "center",
        padding: "40px 20px",
        color: "var(--text-muted)",
      }}
    >
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)", marginBottom: 6 }}>
        {title}
      </div>
      {description && <p style={{ fontSize: 13, marginBottom: action ? 14 : 0 }}>{description}</p>}
      {action}
    </div>
  );
};

EmptyState.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  action: PropTypes.node,
};

export default EmptyState;
