# PharmaFind

## Tech Stack

- React 19
- TypeScript
- Vite
- Custom modular CSS
- Supabase (PostgreSQL + Auth)

## User Roles

### Customer

- Search medicines by generic name, brand, or dosage.
- Find nearby pharmacies within a GPS radius of 2–5 km.
- Filter pharmacies by Open Now status.
- View live stock badges: In Stock, Low Stock, or Out of Stock.
- Place click-and-collect preorders that are held for 30 minutes.
- Upload a prescription photo when preordering restricted medicines.
- Track the live order countdown and status.

### Shop Owner

- Register with store details and a drug license number.
- Remain in a pending state until approved by an Admin.
- Once approved, toggle the store's Open or Closed status.
- Add and edit medicines.
- Update live stock counts, with stock status automatically flagged as In Stock or Low Stock.
- Accept, reject, or complete incoming 30-minute customer preorders.

### Admin

- Use a dedicated verification dashboard to inspect pending shop owner registrations.
- Approve or reject shop owner registrations.
