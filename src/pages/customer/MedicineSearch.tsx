import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { Medicine, Pharmacy } from '../../types/database'
import styles from './MedicineSearch.module.css'

type PharmacySearchRecord = Pick<Pharmacy, 'name' | 'address'>
type SearchMedicine = Pick<
  Medicine,
  'id' | 'name' | 'generic_name' | 'price' | 'stock_quantity' | 'category' | 'pharmacy_id'
> & {
  pharmacies: PharmacySearchRecord | PharmacySearchRecord[]
}

export default function MedicineSearch() {
  const { user } = useAuth()
  const [medicines, setMedicines] = useState<SearchMedicine[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyMedicineId, setBusyMedicineId] = useState<string | null>(null)
  const [heldMedicineIds, setHeldMedicineIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadMedicines() {
      setLoading(true)
      setError(null)
      const { data, error: queryError } = await supabase
        .from('medicines')
        .select('id, name, generic_name, price, stock_quantity, category, pharmacy_id, pharmacies(id, name, address, approval_status)')
        .gt('stock_quantity', 0)
        .order('name', { ascending: true })

      if (!active) return
      if (queryError) {
        setError(queryError.message)
      } else {
        setMedicines((data ?? []) as SearchMedicine[])
      }
      setLoading(false)
    }

    void loadMedicines()
    return () => {
      active = false
    }
  }, [])

  const filteredMedicines = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return medicines

    return medicines.filter((medicine) => (
      medicine.name.toLocaleLowerCase().includes(normalizedQuery)
      || (medicine.generic_name ?? '').toLocaleLowerCase().includes(normalizedQuery)
    ))
  }, [medicines, query])

  async function placeHold(medicine: SearchMedicine) {
    if (!user) {
      setError('Please sign in again before placing a hold.')
      return
    }

    setBusyMedicineId(medicine.id)
    setError(null)
    setNotice(null)
    try {
      const { error: insertError } = await supabase.from('preorders').insert({
        customer_id: user.id,
        pharmacy_id: medicine.pharmacy_id,
        medicine_id: medicine.id,
        quantity: 1,
        status: 'pending',
      })

      if (insertError) throw insertError
      setHeldMedicineIds((current) => [...current, medicine.id])
      setNotice(`Hold confirmed: ${medicine.name} has been reserved for you.`)
    } catch (insertFailure) {
      setError(insertFailure instanceof Error ? insertFailure.message : 'Could not place this medicine on hold.')
    } finally {
      setBusyMedicineId(null)
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Local pharmacy search</p>
        <h1>Find your medicine</h1>
        <p>Search available medicines at approved pharmacies near you.</p>
        <label className={styles.searchBox}>
          <span className={styles.searchIcon} aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or generic name"
            aria-label="Search medicines"
          />
        </label>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <section className={styles.results} aria-label="Medicine search results" aria-live="polite">
        <div className={styles.resultsHeader}>
          <h2>{query.trim() ? 'Search results' : 'Available medicines'}</h2>
          {!loading && <span>{filteredMedicines.length} found</span>}
        </div>
        {loading ? (
          <p className={styles.empty}>Finding available medicines…</p>
        ) : filteredMedicines.length === 0 ? (
          <p className={styles.empty}>
            {query.trim() ? 'No matching medicines found. Try another search.' : 'No medicines are currently available.'}
          </p>
        ) : (
          <div className={styles.grid}>
            {filteredMedicines.map((medicine) => {
              const pharmacy = Array.isArray(medicine.pharmacies)
                ? medicine.pharmacies[0]
                : medicine.pharmacies
              return (
                <article className={styles.card} key={medicine.id}>
                  <div className={styles.cardHeading}>
                    <div>
                      <h3>{medicine.name}</h3>
                      <p>{medicine.generic_name || 'Generic name not listed'}</p>
                    </div>
                    <span className={styles.stockBadge}>{medicine.stock_quantity} available</span>
                  </div>
                  <p className={styles.price}>₹{Number(medicine.price).toFixed(2)}</p>
                  <dl className={styles.details}>
                    <div>
                      <dt>Pharmacy</dt>
                      <dd>{pharmacy?.name ?? 'Pharmacy details unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Store address</dt>
                      <dd>{pharmacy?.address ?? 'Address unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{medicine.category}</dd>
                    </div>
                  </dl>
                  <button
                    className={styles.holdButton}
                    type="button"
                    disabled={busyMedicineId !== null || heldMedicineIds.includes(medicine.id)}
                    onClick={() => void placeHold(medicine)}
                  >
                    {busyMedicineId === medicine.id
                      ? 'Placing hold…'
                      : heldMedicineIds.includes(medicine.id)
                        ? 'Hold placed'
                        : 'Preorder / Hold'}
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
