import PropTypes from "prop-types";

const PageHeader = ({ title, subtitle, actions, icon, tone }) => {
  return (
    <header className="admin-page-header" data-tone={tone}>
      <div className="admin-page-heading">
        {icon && <span className="admin-page-icon">{icon}</span>}
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="admin-page-actions">{actions}</div>}
    </header>
  );
};

PageHeader.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  actions: PropTypes.node,
  icon: PropTypes.node,
  tone: PropTypes.oneOf(["activity", "catalog", "fleet", "communication", "overview", "account"]),
};

export default PageHeader;
