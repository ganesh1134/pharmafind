export type UserRole = 'customer' | 'shop_owner' | 'admin'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface Profile {
  id: string
  full_name: string
  phone: string
  role: UserRole
  created_at: string
}

export interface Pharmacy {
  id: string
  owner_id: string
  name: string
  license_no: string
  address: string
  approval_status: ApprovalStatus
  is_open: boolean
  created_at: string
}

export interface Medicine {
  id: string
  pharmacy_id: string
  name: string
  generic_name: string | null
  brand: string | null
  dosage: string | null
  price: number
  stock_quantity: number
  category: string
  created_at: string
}

export interface Preorder {
  id: string
  customer_id: string
  pharmacy_id: string
  medicine_id: string
  quantity: number
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'expired'
  expires_at: string
  created_at: string
}
