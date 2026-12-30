import { useCallback, useEffect, useState } from "react";
import { MdHistory, MdDownload, MdRefresh } from "react-icons/md";
import Papa from "papaparse";
import { toast } from "react-toastify";
import { getAuditLogs } from "../../api/adminAuditApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import EmptyState from "../../components/common/EmptyState";

const LIMIT = 25;

const AuditLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState("");
  const [uid, setUid] = useState("");
  const [userId, setUserId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [q, setQ] = useState("");

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAuditLogs({
        limit: LIMIT,
        offset,
        type,
        uid: uid.trim(),
        userId: userId.trim(),
        startDate,
        endDate,
        q: q.trim(),
      });
      const list = res?.logs || res?.auditLogs || res?.data?.logs || res?.data || (Array.isArray(res) ? res : []);
      const count = res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setLogs(Array.isArray(list) ? list : []);
      setTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load audit logs."));
    } finally {
      setLoading(false);
    }
  }, [offset, type, uid, userId, startDate, endDate, q]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExportCsv = () => {
    if (logs.length === 0) return;
    const csv = Papa.unparse(
      logs.map((l) => ({
        timestamp: l.createdAt || l.timestamp || "",
        type: l.type || "",
        uid: l.uid || "",
        userId: l.userId?._id || l.userId || "",
        action: l.description || l.action || l.message || "",
        details: typeof (l.metadata || l.details) === "object" ? JSON.stringify(l.metadata || l.details) : (l.metadata || l.details || ""),
      }))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agrowtein-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        icon={<MdHistory aria-hidden="true" />}
        tone="activity"
        title="Audit Logs"
        subtitle="Review control commands, alerts, and configuration changes by date and event type."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={loadLogs}>
              <MdRefresh size={16} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleExportCsv}
              disabled={logs.length === 0}
            >
              <MdDownload size={16} /> Export CSV
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search logs..."
          value={q}
          onChange={(e) => {
            setOffset(0);
            setQ(e.target.value);
          }}
        />
        <select
          value={type}
          onChange={(e) => {
            setOffset(0);
            setType(e.target.value);
          }}
        >
          <option value="">All Types</option>
          <option value="control">control</option>
          <option value="alert">alert</option>
          <option value="config_change">config_change</option>
        </select>
        <input
          type="text"
          placeholder="Filter UID..."
          value={uid}
          onChange={(e) => {
            setOffset(0);
            setUid(e.target.value);
          }}
          style={{ width: 130 }}
        />
        <input
          type="text"
          placeholder="Filter User ID..."
          value={userId}
          onChange={(e) => {
            setOffset(0);
            setUserId(e.target.value);
          }}
          style={{ width: 150 }}
        />
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setOffset(0);
            setStartDate(e.target.value);
          }}
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setOffset(0);
            setEndDate(e.target.value);
          }}
        />
      </div>

      {loading ? (
        <div className="card loading-box">Loading audit logs...</div>
      ) : logs.length === 0 ? (
        <EmptyState title="No audit logs found" description="Try broadening your filters or date range." />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Type</th>
                  <th>Device UID</th>
                  <th>Actor / User</th>
                  <th>Action / Message</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, idx) => (
                  <tr key={log._id || idx}>
                    <td className="text-muted">
                      {log.createdAt || log.timestamp
                        ? new Date(log.createdAt || log.timestamp).toLocaleString()
                        : "—"}
                    </td>
                    <td>
                      <StatusBadge status={log.type || "info"} />
                    </td>
                    <td className="mono">{log.uid || "—"}</td>
                    <td className="mono">
                      {log.userId?.email || log.userId?._id || log.userId || "—"}
                    </td>
                    <td>
                      {log.description ||
                        log.action ||
                        log.message ||
                        (log.metadata && Object.keys(log.metadata).length
                          ? JSON.stringify(log.metadata)
                          : "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination offset={offset} limit={LIMIT} total={total} onPageChange={setOffset} />
        </>
      )}
    </div>
  );
};

export default AuditLogsPage;
