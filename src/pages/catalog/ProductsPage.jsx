import { useCallback, useEffect, useState } from "react";
import { MdInventory2, MdAdd, MdEdit, MdDelete, MdRefresh } from "react-icons/md";
import { toast } from "react-toastify";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../api/productsApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import Modal from "../../components/common/Modal";
import EmptyState from "../../components/common/EmptyState";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const emptyForm = { name: "", modelNumber: "", description: "" };

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getProducts();
      const list = data?.products || data || [];
      setProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load products."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || "",
      modelNumber: p.modelNumber || "",
      description: p.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await updateProduct(editing._id, form);
        toast.success("Product updated.");
      } else {
        await createProduct(form);
        toast.success("Product created.");
      }
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to save product."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (p) => {
    setDeleteTarget(p);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteProduct(deleteTarget._id);
      toast.success("Product deleted.");
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete product."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.modelNumber?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        icon={<MdInventory2 aria-hidden="true" />}
        tone="catalog"
        title="Product Catalog"
        subtitle="Manage hardware models available when provisioning devices."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={loadProducts}>
              <MdRefresh size={16} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <MdAdd size={16} /> Add Product
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search products by name or model number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="card loading-box">Loading product catalog...</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No products found" description="Add a product model to get started." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Model Number</th>
                <th>Description</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p._id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="mono">{p.modelNumber || "—"}</td>
                  <td className="text-muted">{p.description || "—"}</td>
                  <td>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                      <button type="button" className="btn-icon" onClick={() => openEdit(p)}>
                        <MdEdit size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ color: "var(--red-color)" }}
                        onClick={() => handleDelete(p)}
                      >
                        <MdDelete size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Product" : "Add Product"}
      >
        <form onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label>Product Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Model Number *</label>
            <input
              type="text"
              required
              value={form.modelNumber}
              onChange={(e) => setForm({ ...form, modelNumber: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editing ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Product"
        message={`Permanently delete product "${deleteTarget?.name || ""}"?`}
        confirmLabel="Delete Product"
        loading={deleting}
      />
    </div>
  );
};

export default ProductsPage;
