export type Role = 'Admin' | 'School' | 'Kitchen' | 'Officer';

export interface User {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  user_role: Role;
  school_id: string | null;
  kitchen_id: string | null;
  is_active: boolean;
  school_name?: string | null;
  kitchen_name?: string | null;
  created_at?: string;
}

export interface Kitchen {
  kitchen_id: string;
  kitchen_name: string;
  address: string;
  phone: string;
  daily_capacity: number;
  is_active: boolean;
  school_count?: number;
}

export interface School {
  school_id: string;
  kitchen_id: string;
  kitchen_name?: string;
  npsn: string;
  school_name: string;
  school_level: 'SD' | 'SMP' | 'SMA' | 'SMK';
  address: string;
  phone: string;
  is_active: boolean;
  student_count?: number;
}

export interface Menu {
  menu_id: string;
  kitchen_id: string;
  kitchen_name?: string;
  menu_name: string;
  description: string | null;
  calories_kcal: number | null;
  protein_gram: number | null;
  is_active?: boolean;
}

export interface Ingredient {
  ingredient_id: string;
  kitchen_id: string;
  ingredient_name: string;
  unit: string;
  is_active: boolean;
}

export type ReqStatus = 'Submitted' | 'Acknowledged' | 'Cancelled';
export interface Requirement {
  requirement_id: string;
  school_id: string;
  school_name: string;
  kitchen_id: string;
  kitchen_name: string;
  service_date: string;
  required_portion: number;
  target_arrival_time: string;
  req_status: ReqStatus;
  notes: string | null;
  created_by: string;
  created_by_name: string;
  qty_planned: number;
}

export type ProdStatus = 'Planned' | 'In Progress' | 'Completed' | 'Cancelled';
export interface ProductionDetail {
  production_id: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: string;
  quantity_used: number;
}
export interface Production {
  production_id: string;
  kitchen_id: string;
  kitchen_name: string;
  menu_id: string;
  menu_name: string;
  production_date: string;
  produced_portion: number;
  prod_status: ProdStatus;
  started_at: string | null;
  finished_at: string | null;
  notes: string | null;
  recorded_by: string;
  recorded_by_name?: string;
  ingredient_count?: number;
  qty_allocated: number;
  details?: ProductionDetail[];
}

export type DeliveryStatus = 'Pending' | 'Preparing' | 'Ready' | 'In Transit' | 'Delivered' | 'Cancelled';
export interface Delivery {
  delivery_id: string;
  production_id: string;
  requirement_id: string;
  officer_id: string | null;
  officer_name: string | null;
  officer_phone: string | null;
  qty_sent: number;
  delivery_status: DeliveryStatus;
  departed_at: string | null;
  arrived_at: string | null;
  created_at: string;
  kitchen_id: string;
  kitchen_name: string;
  menu_name: string;
  production_date: string;
  produced_portion: number;
  school_id: string;
  school_name: string;
  school_address: string;
  service_date: string;
  target_arrival_time: string;
  required_portion: number;
  receipt_id: string | null;
  distribution_id: string | null;
}

export interface HistoryItem {
  history_id: number;
  status: DeliveryStatus;
  changed_at: string;
  note: string | null;
  changed_by: string;
  changed_by_name: string;
  user_role: Role;
}

export interface Receipt {
  receipt_id: string;
  delivery_id: string;
  received_by_name: string;
  received_at: string;
  qty_received: number;
  qty_damaged: number;
  food_condition: string;
  notes: string | null;
  qty_sent: number;
  service_date: string;
  school_name: string;
  distribution_id: string | null;
}

export interface Distribution {
  distribution_id: string;
  receipt_id: string;
  delivery_id: string;
  distributed_at: string;
  qty_distributed: number;
  qty_leftover: number | null;
  leftover_handling: string | null;
  leftover_recorded_at: string | null;
  recorded_by_name: string;
  notes: string | null;
  qty_good: number;
  service_date: string;
  school_name: string;
}

export interface ReportRow {
  service_date: string;
  school_id: string;
  school_name: string;
  kitchen_id: string;
  kitchen_name: string;
  required_portion: number;
  delivery_id: string | null;
  delivery_status: DeliveryStatus | null;
  qty_sent: number | null;
  qty_received: number | null;
  qty_difference: number | null;
  qty_damaged: number | null;
  food_condition: string | null;
  qty_distributed: number | null;
  qty_leftover: number | null;
  qty_unaccounted: number | null;
  departed_at: string | null;
  arrived_at: string | null;
  arrival_status: 'Belum Tiba' | 'Terlambat' | 'Tepat Waktu';
}

export interface Summary {
  totals: {
    requirements: number;
    required: number;
    sent: number;
    received: number;
    damaged: number;
    distributed: number;
    leftover: number;
    unaccounted: number;
    on_time: number;
    late: number;
    not_arrived: number;
  };
  by_date: { service_date: string; required: number; sent: number; distributed: number }[];
  by_status: { arrival_status: string; total: number }[];
  by_school: { school_id: string; school_name: string; kitchen_name: string; required: number; received: number; distributed: number; late: number }[];
}
