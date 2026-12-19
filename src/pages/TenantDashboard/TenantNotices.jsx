
import { useEffect, useState } from "react";
import { getTenantNotices } from "../../services/noticeService";

function TenantNotices() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    const fetchNotices = async () => {
      try {
        const data = await getTenantNotices();

        if (!ignore) {
          setNotices(data.notices || []);
          setError("");
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              "Unable to load notices"
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchNotices();

    return () => {
      ignore = true;
    };
  }, []);

  if (loading) return <p>Loading notices...</p>;

  return (
    <div className="tenant-notices-page">
      <h2>PG Notices</h2>
      <p>Stay updated with announcements from your PG owner.</p>

      {error && <p className="error-message">{error}</p>}

      {!error && notices.length === 0 ? (
        <p>No notices available right now.</p>
      ) : (
        <div className="tenant-notices-list">
          {notices.map((notice) => (
            <div className="tenant-notice-card" key={notice._id}>
              <h3>{notice.title}</h3>

              <p>{notice.description}</p>

              <p>
                **PG:** {notice.pgId?.name || "Your PG"}
              </p>

              {notice.category && (
                <span>{notice.category}</span>
              )}

              <p>
                Posted:{" "}
                {new Date(notice.createdAt).toLocaleDateString()}
              </p>

              {notice.expiryDate && (
                <p>
                  Expires:{" "}
                  {new Date(notice.expiryDate).toLocaleDateString()}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TenantNotices;
