import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Medicine } from '../../types/database'
import styles from './ShopDashboard.module.css'

interface MedicineForm {
  name: string
  genericName: string
  price: string
  stockQuantity: string
  category: string
}

const emptyForm: MedicineForm = {
  name: '',
  genericName: '',
  price: '',
  stockQuantity: '',
  category: '',
}

export default function ShopDashboard() {
  const { pharmacy } = useAuth()
  const [medicines, setMedicines] = useState<Medicine[]>([])
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({})
  const [form, setForm] = useState<MedicineForm>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [busyMedicineId, setBusyMedicineId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadMedicines = useCallback(async () => {
    if (!pharmacy) {
      return
    }

    try {
      const { data, error: queryError } = await supabase
        .from('medicines')
        .select('*')
        .eq('pharmacy_id', pharmacy.id)
        .order('name', { ascending: true })

      if (queryError) throw queryError
      const items = (data ?? []) as Medicine[]
      setMedicines(items)
      setStockDrafts(Object.fromEntries(items.map((medicine) => [medicine.id, String(medicine.stock_quantity)])))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your inventory.')
    } finally {
      setLoading(false)
    }
  }, [pharmacy])

  useEffect(() => {
    void loadMedicines()
  }, [loadMedicines])

  async function addMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pharmacy) {
      setError('Your pharmacy details could not be found. Please contact support.')
      return
    }

    setAdding(true)
    setError(null)
    setNotice(null)
    try {
      const { error: insertError } = await supabase.from('medicines').insert({
        pharmacy_id: pharmacy.id,
        name: form.name.trim(),
        generic_name: form.genericName.trim() || null,
        price: Number(form.price),
        stock_quantity: Number(form.stockQuantity),
        category: form.category.trim(),
      })

      if (insertError) throw insertError
      setForm(emptyForm)
      setNotice('Medicine added to your inventory.')
      setLoading(true)
      await loadMedicines()
    } catch (insertFailure) {
      setError(insertFailure instanceof Error ? insertFailure.message : 'Could not add this medicine.')
    } finally {
      setAdding(false)
    }
  }

  async function updateStock(medicine: Medicine) {
    const stockQuantity = Number(stockDrafts[medicine.id])
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      setError('Stock quantity must be a whole number greater than or equal to zero.')
      return
    }

    setBusyMedicineId(medicine.id)
    setError(null)
    setNotice(null)
    try {
      const { data, error: updateError } = await supabase
        .from('medicines')
        .update({ stock_quantity: stockQuantity })
        .eq('id', medicine.id)
        .eq('pharmacy_id', medicine.pharmacy_id)
        .select('id')
        .maybeSingle()

      if (updateError) throw updateError
      if (!data) throw new Error('This medicine could not be updated. Refresh and try again.')
      setMedicines((current) => current.map((item) => (
        item.id === medicine.id ? { ...item, stock_quantity: stockQuantity } : item
      )))
      setNotice(`Stock updated for ${medicine.name}.`)
    } catch (updateFailure) {
      setError(updateFailure instanceof Error ? updateFailure.message : 'Could not update stock.')
    } finally {
      setBusyMedicineId(null)
    }
  }

  async function deleteMedicine(medicine: Medicine) {
    setBusyMedicineId(medicine.id)
    setError(null)
    setNotice(null)
    try {
      const { data, error: deleteError } = await supabase
        .from('medicines')
        .delete()
        .eq('id', medicine.id)
        .eq('pharmacy_id', medicine.pharmacy_id)
        .select('id')
        .maybeSingle()

      if (deleteError) throw deleteError
      if (!data) throw new Error('This medicine could not be deleted. Refresh and try again.')
      setMedicines((current) => current.filter((item) => item.id !== medicine.id))
      setStockDrafts((current) => {
        const next = { ...current }
        delete next[medicine.id]
        return next
      })
      setNotice(`${medicine.name} was removed from your inventory.`)
    } catch (deleteFailure) {
      setError(deleteFailure instanceof Error ? deleteFailure.message : 'Could not delete this medicine.')
    } finally {
      setBusyMedicineId(null)
    }
  }

  if (!pharmacy) {
    return (
      <main className={styles.page}>
        <p className={styles.error} role="alert">
          Your pharmacy details could not be found. Please contact support.
        </p>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Shop management</p>
          <h1>{pharmacy?.name ?? 'Your pharmacy'}</h1>
          <p>Manage your medicine listings and keep stock counts up to date.</p>
        </div>
        <span className={styles.address}>{pharmacy?.address}</span>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <section className={styles.panel} aria-labelledby="add-medicine-heading">
        <div className={styles.panelHeader}>
          <div>
            <p className={styles.eyebrow}>Inventory</p>
            <h2 id="add-medicine-heading">Add a medicine</h2>
          </div>
        </div>
        <form className={styles.addForm} onSubmit={(event) => void addMedicine(event)}>
          <label className={styles.field}>
            Medicine name
            <input
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />
          </label>
          <label className={styles.field}>
            Generic name <span>Optional</span>
            <input
              value={form.genericName}
              onChange={(event) => setForm((current) => ({ ...current, genericName: event.target.value }))}
            />
          </label>
          <label className={styles.field}>
            Price
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.price}
              onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
            />
          </label>
          <label className={styles.field}>
            Stock quantity
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.stockQuantity}
              onChange={(event) => setForm((current) => ({ ...current, stockQuantity: event.target.value }))}
            />
          </label>
          <label className={styles.field}>
            Category
            <input
              required
              value={form.category}
              onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
            />
          </label>
          <button className={styles.addButton} type="submit" disabled={adding}>
            {adding ? 'Adding…' : 'Add medicine'}
          </button>
        </form>
      </section>

      <section className={styles.panel} aria-labelledby="inventory-heading">
        <div className={styles.panelHeader}>
          <div>
            <p className={styles.eyebrow}>Your listings</p>
            <h2 id="inventory-heading">Medicine inventory</h2>
          </div>
          <span className={styles.count}>{medicines.length}</span>
        </div>

        {loading ? (
          <p className={styles.empty}>Loading inventory…</p>
        ) : medicines.length === 0 ? (
          <p className={styles.empty}>No medicines listed yet. Add one above to get started.</p>
        ) : (
          <div className={styles.list}>
            {medicines.map((medicine) => (
              <article className={styles.medicine} key={medicine.id}>
                <div className={styles.medicineDetails}>
                  <h3>{medicine.name}</h3>
                  <p>{medicine.generic_name || 'Generic name not provided'} · {medicine.category}</p>
                  <strong>₹{Number(medicine.price).toFixed(2)}</strong>
                </div>
                <form
                  className={styles.stockForm}
                  onSubmit={(event) => {
                    event.preventDefault()
                    void updateStock(medicine)
                  }}
                >
                  <label>
                    Stock
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      aria-label={`Stock quantity for ${medicine.name}`}
                      value={stockDrafts[medicine.id] ?? ''}
                      onChange={(event) => setStockDrafts((current) => ({
                        ...current,
                        [medicine.id]: event.target.value,
                      }))}
                    />
                  </label>
                  <button className={styles.saveButton} type="submit" disabled={busyMedicineId !== null}>
                    Save stock
                  </button>
                  <button
                    className={styles.deleteButton}
                    type="button"
                    disabled={busyMedicineId !== null}
                    onClick={() => void deleteMedicine(medicine)}
                  >
                    {busyMedicineId === medicine.id ? 'Saving…' : 'Delete'}
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
