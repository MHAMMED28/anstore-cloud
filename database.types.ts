export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          after_data: Json | null
          before_data: Json | null
          entity_id: string | null
          entity_type: string
          id: number
          metadata: Json
          occurred_at: string
          request_id: string | null
          store_id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: Json
          occurred_at?: string
          request_id?: string | null
          store_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: Json
          occurred_at?: string
          request_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_dispositions: {
        Row: {
          account: Database["public"]["Enums"]["ledger_account"]
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          disposition_type: Database["public"]["Enums"]["credit_disposition_type"]
          id: string
          notes: string | null
          order_id: string
          payment_id: string | null
          store_id: string
        }
        Insert: {
          account: Database["public"]["Enums"]["ledger_account"]
          amount: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          disposition_type?: Database["public"]["Enums"]["credit_disposition_type"]
          id?: string
          notes?: string | null
          order_id: string
          payment_id?: string | null
          store_id: string
        }
        Update: {
          account?: Database["public"]["Enums"]["ledger_account"]
          amount?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          disposition_type?: Database["public"]["Enums"]["credit_disposition_type"]
          id?: string
          notes?: string | null
          order_id?: string
          payment_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_dispositions_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "credit_dispositions_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "credit_dispositions_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "credit_dispositions_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "credit_dispositions_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "credit_dispositions_payment_fk"
            columns: ["store_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "credit_dispositions_payment_fk"
            columns: ["store_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "v_order_payment_history"
            referencedColumns: ["store_id", "payment_id"]
          },
          {
            foreignKeyName: "credit_dispositions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          alternate_phone: string | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          primary_phone: string
          source_customer_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          alternate_phone?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          primary_phone: string
          source_customer_id?: string | null
          source_system?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          alternate_phone?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          primary_phone?: string
          source_customer_id?: string | null
          source_system?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_runs: {
        Row: {
          chargeable: boolean
          created_at: string
          created_by: string | null
          cycle_no: number
          delivered_at: string | null
          delivery_fee_snapshot: number
          dispatched_at: string
          id: string
          idempotency_key: string
          notes: string | null
          order_id: string
          returned_at: string | null
          store_id: string
          voided_at: string | null
        }
        Insert: {
          chargeable?: boolean
          created_at?: string
          created_by?: string | null
          cycle_no: number
          delivered_at?: string | null
          delivery_fee_snapshot?: number
          dispatched_at: string
          id?: string
          idempotency_key: string
          notes?: string | null
          order_id: string
          returned_at?: string | null
          store_id: string
          voided_at?: string | null
        }
        Update: {
          chargeable?: boolean
          created_at?: string
          created_by?: string | null
          cycle_no?: number
          delivered_at?: string | null
          delivery_fee_snapshot?: number
          dispatched_at?: string
          id?: string
          idempotency_key?: string
          notes?: string | null
          order_id?: string
          returned_at?: string | null
          store_id?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          expense_at: string
          id: string
          idempotency_key: string | null
          source_expense_id: string | null
          source_system: string | null
          status: Database["public"]["Enums"]["expense_status"]
          store_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          created_by?: string | null
          description: string
          expense_at: string
          id?: string
          idempotency_key?: string | null
          source_expense_id?: string | null
          source_system?: string | null
          status?: Database["public"]["Enums"]["expense_status"]
          store_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expense_at?: string
          id?: string
          idempotency_key?: string | null
          source_expense_id?: string | null
          source_system?: string | null
          status?: Database["public"]["Enums"]["expense_status"]
          store_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_batches: {
        Row: {
          completed_at: string | null
          created_by: string | null
          id: string
          imported_count: number
          notes: string | null
          rejected_count: number
          source_export_checksum: string
          source_system: string
          staged_count: number
          started_at: string
          status: Database["public"]["Enums"]["migration_batch_status"]
          store_id: string
        }
        Insert: {
          completed_at?: string | null
          created_by?: string | null
          id?: string
          imported_count?: number
          notes?: string | null
          rejected_count?: number
          source_export_checksum: string
          source_system: string
          staged_count?: number
          started_at?: string
          status?: Database["public"]["Enums"]["migration_batch_status"]
          store_id: string
        }
        Update: {
          completed_at?: string | null
          created_by?: string | null
          id?: string
          imported_count?: number
          notes?: string | null
          rejected_count?: number
          source_export_checksum?: string
          source_system?: string
          staged_count?: number
          started_at?: string
          status?: Database["public"]["Enums"]["migration_batch_status"]
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "migration_batches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_rows: {
        Row: {
          batch_id: string
          entity_type: string
          id: number
          imported_at: string | null
          raw_data: Json
          rejected_reason: string | null
          source_hash: string
          source_id: string
          store_id: string
          target_id: string | null
        }
        Insert: {
          batch_id: string
          entity_type: string
          id?: never
          imported_at?: string | null
          raw_data: Json
          rejected_reason?: string | null
          source_hash: string
          source_id: string
          store_id: string
          target_id?: string | null
        }
        Update: {
          batch_id?: string
          entity_type?: string
          id?: never
          imported_at?: string | null
          raw_data?: Json
          rejected_reason?: string | null
          source_hash?: string
          source_id?: string
          store_id?: string
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "migration_rows_batch_fk"
            columns: ["store_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "migration_batches"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "migration_rows_batch_fk"
            columns: ["store_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "v_migration_batch_reconciliation"
            referencedColumns: ["store_id", "batch_id"]
          },
          {
            foreignKeyName: "migration_rows_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          id: string
          line_discount: number
          line_no: number
          line_total: number | null
          order_id: string
          product_name: string
          quantity: number
          source_item_id: string | null
          source_system: string | null
          store_id: string
          unit_price: number
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          line_discount?: number
          line_no: number
          line_total?: number | null
          order_id: string
          product_name: string
          quantity: number
          source_item_id?: string | null
          source_system?: string | null
          store_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          line_discount?: number
          line_no?: number
          line_total?: number | null
          order_id?: string
          product_name?: string
          quantity?: number
          source_item_id?: string | null
          source_system?: string | null
          store_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "order_items_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_items_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_items_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_items_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          order_id: string
          reason: string | null
          store_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id: string
          reason?: string | null
          store_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id?: string
          reason?: string | null
          store_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "order_status_history_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_status_history_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_status_history_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_status_history_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "order_status_history_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          archived_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          delivery_collection_mode?: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date?: string | null
          delivery_fee?: number
          delivery_included?: boolean
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          design_notes?: string | null
          details?: string | null
          id?: string
          idempotency_key?: string | null
          internal_notes?: string | null
          order_discount?: number
          order_number: string
          order_sequence: number
          order_status?: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint?: string | null
          sales_status?: Database["public"]["Enums"]["sales_status"]
          source_order_id?: string | null
          source_system?: string | null
          store_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          delivery_collection_mode?: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date?: string | null
          delivery_fee?: number
          delivery_included?: boolean
          delivery_time_from?: string | null
          delivery_time_to?: string | null
          design_notes?: string | null
          details?: string | null
          id?: string
          idempotency_key?: string | null
          internal_notes?: string | null
          order_discount?: number
          order_number?: string
          order_sequence?: number
          order_status?: Database["public"]["Enums"]["order_status"]
          order_year?: number
          request_fingerprint?: string | null
          sales_status?: Database["public"]["Enums"]["sales_status"]
          source_order_id?: string | null
          source_system?: string | null
          store_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_tenant_fk"
            columns: ["store_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          account: Database["public"]["Enums"]["ledger_account"]
          amount: number
          created_at: string
          id: string
          order_id: string
          payment_id: string
          store_id: string
        }
        Insert: {
          account: Database["public"]["Enums"]["ledger_account"]
          amount: number
          created_at?: string
          id?: string
          order_id: string
          payment_id: string
          store_id: string
        }
        Update: {
          account?: Database["public"]["Enums"]["ledger_account"]
          amount?: number
          created_at?: string
          id?: string
          order_id?: string
          payment_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_payment_order_fk"
            columns: ["store_id", "payment_id", "order_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["store_id", "id", "order_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_order_fk"
            columns: ["store_id", "payment_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_payment_history"
            referencedColumns: ["store_id", "payment_id", "order_id"]
          },
          {
            foreignKeyName: "payment_allocations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          direction: Database["public"]["Enums"]["payment_direction"]
          id: string
          idempotency_key: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          order_id: string
          payment_kind: Database["public"]["Enums"]["payment_kind"]
          received_at: string
          replaces_payment_id: string | null
          source_payment_id: string | null
          source_system: string | null
          status: Database["public"]["Enums"]["payment_status"]
          store_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          direction: Database["public"]["Enums"]["payment_direction"]
          id?: string
          idempotency_key: string
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          order_id: string
          payment_kind: Database["public"]["Enums"]["payment_kind"]
          received_at: string
          replaces_payment_id?: string | null
          source_payment_id?: string | null
          source_system?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          store_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          direction?: Database["public"]["Enums"]["payment_direction"]
          id?: string
          idempotency_key?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          order_id?: string
          payment_kind?: Database["public"]["Enums"]["payment_kind"]
          received_at?: string
          replaces_payment_id?: string | null
          source_payment_id?: string | null
          source_system?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          store_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_replacement_fk"
            columns: ["store_id", "replaces_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "payments_replacement_fk"
            columns: ["store_id", "replaces_payment_id"]
            isOneToOne: false
            referencedRelation: "v_order_payment_history"
            referencedColumns: ["store_id", "payment_id"]
          },
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      store_members: {
        Row: {
          created_at: string
          invited_at: string | null
          joined_at: string | null
          role: Database["public"]["Enums"]["member_role"]
          status: Database["public"]["Enums"]["membership_status"]
          store_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          invited_at?: string | null
          joined_at?: string | null
          role: Database["public"]["Enums"]["member_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          store_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_at?: string | null
          joined_at?: string | null
          role?: Database["public"]["Enums"]["member_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          store_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_order_sequences: {
        Row: {
          last_value: number
          sequence_year: number
          store_id: string
          updated_at: string
        }
        Insert: {
          last_value?: number
          sequence_year: number
          store_id: string
          updated_at?: string
        }
        Update: {
          last_value?: number
          sequence_year?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_order_sequences_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          archived_at: string | null
          code: string
          created_at: string
          currency: string
          id: string
          name_ar: string
          name_en: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          code: string
          created_at?: string
          currency?: string
          id?: string
          name_ar: string
          name_en?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          code?: string
          created_at?: string
          currency?: string
          id?: string
          name_ar?: string
          name_en?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_collections_by_day: {
        Row: {
          delivery_receipts: number | null
          delivery_refunds: number | null
          report_date: string | null
          store_id: string | null
          store_receipts: number | null
          store_refunds: number | null
          total_net_cash_movement: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_dashboard_by_day: {
        Row: {
          active_orders_created: number | null
          confirmed_orders: number | null
          delivery_dispatches: number | null
          delivery_fees: number | null
          delivery_receipts: number | null
          delivery_refunds: number | null
          expense_count: number | null
          expenses: number | null
          orders_created: number | null
          report_date: string | null
          store_id: string | null
          store_receipts: number | null
          store_refunds: number | null
          store_sales: number | null
        }
        Relationships: []
      }
      v_delivery_by_day: {
        Row: {
          delivery_fees: number | null
          dispatch_count: number | null
          order_count: number | null
          report_date: string | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_delivery_report_detail: {
        Row: {
          chargeable: boolean | null
          chargeable_delivery_fee: number | null
          customer_name: string | null
          customer_phone: string | null
          cycle_no: number | null
          delivery_address: string | null
          delivery_fee_snapshot: number | null
          delivery_run_id: string | null
          dispatched_at: string | null
          order_id: string | null
          order_number: string | null
          outcome: Database["public"]["Enums"]["delivery_run_outcome"] | null
          report_date: string | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "delivery_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_expenses_by_day: {
        Row: {
          expense_count: number | null
          expenses: number | null
          report_date: string | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_migration_batch_reconciliation: {
        Row: {
          actual_imported_rows: number | null
          actual_rejected_rows: number | null
          actual_staged_rows: number | null
          batch_id: string | null
          distinct_source_rows: number | null
          imported_count: number | null
          pending_rows: number | null
          rejected_count: number | null
          source_system: string | null
          staged_count: number | null
          status: Database["public"]["Enums"]["migration_batch_status"] | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "migration_batches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_order_financials: {
        Row: {
          active_item_count: number | null
          archived_at: string | null
          confirmed_at: string | null
          delivery_balance_signed: number | null
          delivery_collection_mode:
            | Database["public"]["Enums"]["delivery_collection_mode"]
            | null
          delivery_customer_credit: number | null
          delivery_customer_due: number | null
          delivery_due_date: string | null
          delivery_fee: number | null
          delivery_net_collected: number | null
          delivery_remaining: number | null
          gross_item_amount: number | null
          item_total_after_line_discounts: number | null
          line_discounts: number | null
          order_discount: number | null
          order_id: string | null
          order_number: string | null
          order_status: Database["public"]["Enums"]["order_status"] | null
          payment_status: string | null
          quoted_store_total: number | null
          recognized_store_sales: number | null
          sales_status: Database["public"]["Enums"]["sales_status"] | null
          store_balance_signed: number | null
          store_customer_credit: number | null
          store_id: string | null
          store_net_collected: number | null
          store_remaining: number | null
          total_customer_credit: number | null
          total_customer_due_display: number | null
          total_net_collected: number | null
          total_remaining_display: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_order_item_totals: {
        Row: {
          active_item_count: number | null
          gross_item_amount: number | null
          item_total_after_line_discounts: number | null
          line_discounts: number | null
          order_id: string | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_order_payment_history: {
        Row: {
          amount: number | null
          created_at: string | null
          delivery_allocation: number | null
          direction: Database["public"]["Enums"]["payment_direction"] | null
          method: Database["public"]["Enums"]["payment_method"] | null
          notes: string | null
          order_id: string | null
          payment_id: string | null
          payment_kind: Database["public"]["Enums"]["payment_kind"] | null
          received_at: string | null
          replaces_payment_id: string | null
          status: Database["public"]["Enums"]["payment_status"] | null
          store_allocation: number | null
          store_id: string | null
          void_reason: string | null
          voided_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_financials"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_order_item_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_workspace"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "v_payment_account_totals"
            referencedColumns: ["store_id", "order_id"]
          },
          {
            foreignKeyName: "payments_replacement_fk"
            columns: ["store_id", "replaces_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "payments_replacement_fk"
            columns: ["store_id", "replaces_payment_id"]
            isOneToOne: false
            referencedRelation: "v_order_payment_history"
            referencedColumns: ["store_id", "payment_id"]
          },
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_orders_created_by_day: {
        Row: {
          active_order_count: number | null
          order_count: number | null
          report_date: string | null
          store_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_orders_workspace: {
        Row: {
          active_item_count: number | null
          archived_at: string | null
          confirmed_at: string | null
          created_at: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode:
            | Database["public"]["Enums"]["delivery_collection_mode"]
            | null
          delivery_customer_credit: number | null
          delivery_customer_due: number | null
          delivery_due_date: string | null
          delivery_fee: number | null
          delivery_included: boolean | null
          delivery_net_collected: number | null
          delivery_remaining: number | null
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          internal_notes: string | null
          order_discount: number | null
          order_id: string | null
          order_number: string | null
          order_status: Database["public"]["Enums"]["order_status"] | null
          payment_status: string | null
          quoted_store_total: number | null
          recognized_store_sales: number | null
          sales_status: Database["public"]["Enums"]["sales_status"] | null
          store_customer_credit: number | null
          store_id: string | null
          store_net_collected: number | null
          store_remaining: number | null
          total_customer_credit: number | null
          total_customer_due_display: number | null
          total_net_collected: number | null
          total_remaining_display: number | null
          updated_at: string | null
          version: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_payment_account_totals: {
        Row: {
          delivery_net_collected: number | null
          order_id: string | null
          store_id: string | null
          store_net_collected: number | null
          total_net_collected: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sales_by_day: {
        Row: {
          confirmed_order_count: number | null
          delivery_customer_due: number | null
          delivery_fees_reference: number | null
          report_date: string | null
          store_id: string | null
          store_sales: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      rpc_archive_order: {
        Args: { p_expected_version: number; p_order_id: string }
        Returns: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_cancel_order: {
        Args: {
          p_expected_version: number
          p_order_id: string
          p_reason: string
          p_request_id: string
        }
        Returns: {
          active_item_count: number | null
          archived_at: string | null
          confirmed_at: string | null
          delivery_balance_signed: number | null
          delivery_collection_mode:
            | Database["public"]["Enums"]["delivery_collection_mode"]
            | null
          delivery_customer_credit: number | null
          delivery_customer_due: number | null
          delivery_due_date: string | null
          delivery_fee: number | null
          delivery_net_collected: number | null
          delivery_remaining: number | null
          gross_item_amount: number | null
          item_total_after_line_discounts: number | null
          line_discounts: number | null
          order_discount: number | null
          order_id: string | null
          order_number: string | null
          order_status: Database["public"]["Enums"]["order_status"] | null
          payment_status: string | null
          quoted_store_total: number | null
          recognized_store_sales: number | null
          sales_status: Database["public"]["Enums"]["sales_status"] | null
          store_balance_signed: number | null
          store_customer_credit: number | null
          store_id: string | null
          store_net_collected: number | null
          store_remaining: number | null
          total_customer_credit: number | null
          total_customer_due_display: number | null
          total_net_collected: number | null
          total_remaining_display: number | null
        }
        SetofOptions: {
          from: "*"
          to: "v_order_financials"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_complete_delivery: {
        Args: { p_delivered_at?: string; p_delivery_run_id: string }
        Returns: {
          chargeable: boolean
          created_at: string
          created_by: string | null
          cycle_no: number
          delivered_at: string | null
          delivery_fee_snapshot: number
          dispatched_at: string
          id: string
          idempotency_key: string
          notes: string | null
          order_id: string
          returned_at: string | null
          store_id: string
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "delivery_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_confirm_order: {
        Args: {
          p_confirmed_at?: string
          p_expected_version: number
          p_order_id: string
        }
        Returns: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_create_customer: {
        Args: {
          p_address?: string
          p_alternate_phone?: string
          p_name: string
          p_notes?: string
          p_primary_phone: string
          p_store_id: string
        }
        Returns: {
          address: string | null
          alternate_phone: string | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          primary_phone: string
          source_customer_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_create_order: {
        Args: {
          p_customer_id?: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address?: string
          p_delivery_collection_mode?: Database["public"]["Enums"]["delivery_collection_mode"]
          p_delivery_due_date?: string
          p_delivery_fee?: number
          p_delivery_included?: boolean
          p_delivery_time_from?: string
          p_delivery_time_to?: string
          p_design_notes?: string
          p_details?: string
          p_idempotency_key: string
          p_internal_notes?: string
          p_items?: Json
          p_order_discount?: number
          p_store_id: string
        }
        Returns: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_delivery_daily: {
        Args: { p_report_date: string; p_store_id: string }
        Returns: {
          chargeable: boolean | null
          chargeable_delivery_fee: number | null
          customer_name: string | null
          customer_phone: string | null
          cycle_no: number | null
          delivery_address: string | null
          delivery_fee_snapshot: number | null
          delivery_run_id: string | null
          dispatched_at: string | null
          order_id: string | null
          order_number: string | null
          outcome: Database["public"]["Enums"]["delivery_run_outcome"] | null
          report_date: string | null
          store_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_delivery_report_detail"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      rpc_dispatch_order: {
        Args: {
          p_dispatched_at?: string
          p_idempotency_key: string
          p_notes?: string
          p_order_id: string
        }
        Returns: {
          chargeable: boolean
          created_at: string
          created_by: string | null
          cycle_no: number
          delivered_at: string | null
          delivery_fee_snapshot: number
          dispatched_at: string
          id: string
          idempotency_key: string
          notes: string | null
          order_id: string
          returned_at: string | null
          store_id: string
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "delivery_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_order_read_model: { Args: { p_order_id: string }; Returns: Json }
      rpc_record_expense: {
        Args: {
          p_amount: number
          p_category: string
          p_description: string
          p_expense_at?: string
          p_idempotency_key: string
          p_store_id: string
        }
        Returns: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          expense_at: string
          id: string
          idempotency_key: string | null
          source_expense_id: string | null
          source_system: string | null
          status: Database["public"]["Enums"]["expense_status"]
          store_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_register_payment: {
        Args: {
          p_allocations: Json
          p_amount: number
          p_direction: Database["public"]["Enums"]["payment_direction"]
          p_idempotency_key: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_notes?: string
          p_order_id: string
          p_payment_kind: Database["public"]["Enums"]["payment_kind"]
          p_received_at?: string
          p_source_payment_id?: string
          p_source_system?: string
          p_store_id: string
        }
        Returns: {
          delivery_customer_credit: number
          delivery_remaining: number
          idempotent_replay: boolean
          payment_id: string
          payment_state: string
          store_customer_credit: number
          store_remaining: number
        }[]
      }
      rpc_replace_draft_order_items: {
        Args: {
          p_expected_version: number
          p_idempotency_key: string
          p_items: Json
          p_order_id: string
          p_store_id: string
        }
        Returns: {
          active_item_count: number
          audit_log_id: number
          current_version: number
          idempotent_replay: boolean
          order_id: string
          order_number: string
          previous_version: number
          quoted_store_total: number
          request_id: string
        }[]
      }
      rpc_replace_payment: {
        Args: {
          p_allocations: Json
          p_amount: number
          p_direction: Database["public"]["Enums"]["payment_direction"]
          p_method: Database["public"]["Enums"]["payment_method"]
          p_new_idempotency_key: string
          p_notes?: string
          p_old_payment_id: string
          p_payment_kind: Database["public"]["Enums"]["payment_kind"]
          p_received_at?: string
          p_void_reason: string
        }
        Returns: {
          delivery_customer_credit: number
          delivery_remaining: number
          idempotent_replay: boolean
          payment_id: string
          payment_state: string
          store_customer_credit: number
          store_remaining: number
        }[]
      }
      rpc_report_summary: {
        Args: { p_date_from: string; p_date_to: string; p_store_id: string }
        Returns: {
          confirmed_orders: number
          customer_credit: number
          delivery_fees: number
          delivery_outstanding: number
          delivery_receipts: number
          delivery_refunds: number
          expenses: number
          orders_created: number
          overdue_orders: number
          store_outstanding: number
          store_receipts: number
          store_refunds: number
          store_sales: number
          upcoming_orders: number
        }[]
      }
      rpc_return_delivery: {
        Args: {
          p_delivery_run_id: string
          p_notes?: string
          p_returned_at?: string
        }
        Returns: {
          chargeable: boolean
          created_at: string
          created_by: string | null
          cycle_no: number
          delivered_at: string | null
          delivery_fee_snapshot: number
          dispatched_at: string
          id: string
          idempotency_key: string
          notes: string | null
          order_id: string
          returned_at: string | null
          store_id: string
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "delivery_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_set_order_status: {
        Args: {
          p_expected_version: number
          p_order_id: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_sms_payload_data: { Args: { p_order_id: string }; Returns: Json }
      rpc_update_order: {
        Args: {
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address: string
          p_delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          p_delivery_due_date: string
          p_delivery_fee: number
          p_delivery_included: boolean
          p_delivery_time_from: string
          p_delivery_time_to: string
          p_design_notes: string
          p_details: string
          p_expected_version: number
          p_internal_notes: string
          p_order_discount: number
          p_order_id: string
        }
        Returns: {
          archived_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          delivery_collection_mode: Database["public"]["Enums"]["delivery_collection_mode"]
          delivery_due_date: string | null
          delivery_fee: number
          delivery_included: boolean
          delivery_time_from: string | null
          delivery_time_to: string | null
          design_notes: string | null
          details: string | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          order_discount: number
          order_number: string
          order_sequence: number
          order_status: Database["public"]["Enums"]["order_status"]
          order_year: number
          request_fingerprint: string | null
          sales_status: Database["public"]["Enums"]["sales_status"]
          source_order_id: string | null
          source_system: string | null
          store_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_void_expense: {
        Args: { p_expense_id: string; p_reason: string }
        Returns: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          expense_at: string
          id: string
          idempotency_key: string | null
          source_expense_id: string | null
          source_system: string | null
          status: Database["public"]["Enums"]["expense_status"]
          store_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rpc_void_payment: {
        Args: { p_payment_id: string; p_reason: string; p_request_id: string }
        Returns: {
          amount: number
          created_at: string
          created_by: string | null
          direction: Database["public"]["Enums"]["payment_direction"]
          id: string
          idempotency_key: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          order_id: string
          payment_kind: Database["public"]["Enums"]["payment_kind"]
          received_at: string
          replaces_payment_id: string | null
          source_payment_id: string | null
          source_system: string | null
          status: Database["public"]["Enums"]["payment_status"]
          store_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      credit_disposition_type:
        | "open"
        | "refund"
        | "store_credit"
        | "forfeit"
        | "adjustment"
      delivery_collection_mode:
        | "none"
        | "customer_via_store"
        | "customer_direct"
      delivery_run_outcome: "active" | "delivered" | "returned" | "voided"
      expense_status: "draft" | "posted" | "voided"
      ledger_account: "store" | "delivery"
      member_role: "owner" | "admin" | "accountant" | "staff" | "viewer"
      membership_status: "invited" | "active" | "suspended"
      migration_batch_status:
        | "staged"
        | "validated"
        | "imported"
        | "failed"
        | "rolled_back"
      order_status:
        | "draft"
        | "new"
        | "preparing"
        | "ready"
        | "out_for_delivery"
        | "delivered"
        | "cancelled"
      payment_direction: "receipt" | "refund"
      payment_kind:
        | "deposit"
        | "partial"
        | "balance"
        | "full"
        | "delivery_fee"
        | "refund"
        | "migration"
        | "adjustment"
      payment_method: "cash" | "bank_transfer" | "card" | "wallet" | "other"
      payment_status: "posted" | "voided"
      sales_status: "draft" | "confirmed" | "void"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      credit_disposition_type: [
        "open",
        "refund",
        "store_credit",
        "forfeit",
        "adjustment",
      ],
      delivery_collection_mode: [
        "none",
        "customer_via_store",
        "customer_direct",
      ],
      delivery_run_outcome: ["active", "delivered", "returned", "voided"],
      expense_status: ["draft", "posted", "voided"],
      ledger_account: ["store", "delivery"],
      member_role: ["owner", "admin", "accountant", "staff", "viewer"],
      membership_status: ["invited", "active", "suspended"],
      migration_batch_status: [
        "staged",
        "validated",
        "imported",
        "failed",
        "rolled_back",
      ],
      order_status: [
        "draft",
        "new",
        "preparing",
        "ready",
        "out_for_delivery",
        "delivered",
        "cancelled",
      ],
      payment_direction: ["receipt", "refund"],
      payment_kind: [
        "deposit",
        "partial",
        "balance",
        "full",
        "delivery_fee",
        "refund",
        "migration",
        "adjustment",
      ],
      payment_method: ["cash", "bank_transfer", "card", "wallet", "other"],
      payment_status: ["posted", "voided"],
      sales_status: ["draft", "confirmed", "void"],
    },
  },
} as const

