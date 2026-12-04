import PropTypes from "prop-types";

const VARIANT_MAP = {
  online: "badge-green",
  active: "badge-green",
  resolved: "badge-green",
  reviewed: "badge-green",
  success: "badge-green",
  on: "badge-green",

  offline: "badge-gray",
  unclaimed: "badge-gray",
  off: "badge-gray",

  grace: "badge-amber",
  in_progress: "badge-amber",
  timed_out: "badge-amber",
  warning: "badge-amber",
  pending: "badge-amber",

  completed: "badge-green",
  succeeded: "badge-green",

  suspended_blocked: "badge-red",
  suspended: "badge-red",
  critical: "badge-red",
  failed: "badge-red",
  rejected: "badge-red",
  error: "badge-red",

  open: "badge-blue",
  new: "badge-blue",
  info: "badge-blue",
  queued: "badge-blue",
  user: "badge-blue",
  control: "badge-blue",

  admin: "badge-purple",
  config_change: "badge-purple",
  alert: "badge-amber",
};

const StatusBadge = ({ status, label, variant }) => {
  const normalized = String(status || "").toLowerCase();
  const badgeClass = variant || VARIANT_MAP[normalized] || "badge-gray";
  const display = label || String(status || "—").replace(/_/g, " ");

  return <span className={`status-badge ${badgeClass}`}>{display}</span>;
};

StatusBadge.propTypes = {
  status: PropTypes.oneOfType([PropTypes.string, PropTypes.bool]),
  label: PropTypes.string,
  variant: PropTypes.string,
};

export default StatusBadge;
