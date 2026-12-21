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
    PostgrestVersion: "13.0.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          created_at: string
          id: string
          is_default: boolean
          line1: string
          line2: string | null
          name: string
          phone: string
          pincode: string
          tag: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          is_default?: boolean
          line1: string
          line2?: string | null
          name: string
          phone: string
          pincode: string
          tag?: string
          user_id: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          is_default?: boolean
          line1?: string
          line2?: string | null
          name?: string
          phone?: string
          pincode?: string
          tag?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          delivery_fee_paise: number
          free_above_paise: number
          handling_fee_paise: number
          id: boolean
          rain_fee_paise: number
          signup_credit_paise: number
        }
        ComputedFields: never
        Insert: {
          delivery_fee_paise?: number
          free_above_paise?: number
          handling_fee_paise?: number
          id?: boolean
          rain_fee_paise?: number
          signup_credit_paise?: number
        }
        Update: {
          delivery_fee_paise?: number
          free_above_paise?: number
          handling_fee_paise?: number
          id?: boolean
          rain_fee_paise?: number
          signup_credit_paise?: number
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          product_id: string
          qty: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          product_id: string
          qty: number
          user_id: string
        }
        Update: {
          product_id?: string
          qty?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          art: string | null
          id: string
          label: string
          sort: number
          tint: string | null
        }
        ComputedFields: never
        Insert: {
          art?: string | null
          id: string
          label: string
          sort?: number
          tint?: string | null
        }
        Update: {
          art?: string | null
          id?: string
          label?: string
          sort?: number
          tint?: string | null
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_code: string
          created_at: string
          id: string
          order_id: string
          released_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_code: string
          created_at?: string
          id?: string
          order_id: string
          released_at?: string | null
          user_id: string
        }
        Update: {
          coupon_code?: string
          created_at?: string
          id?: string
          order_id?: string
          released_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_code_fkey"
            columns: ["coupon_code"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "coupon_redemptions_coupon_code_fkey"
            columns: ["coupon_code"]
            isOneToOne: false
            referencedRelation: "coupons_public"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          cap_paise: number | null
          code: string
          detail: string
          expires_at: string | null
          first_order_only: boolean
          max_uses: number | null
          min_paise: number
          per_user_limit: number | null
          starts_at: string | null
          title: string
          type: string
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cap_paise?: number | null
          code: string
          detail: string
          expires_at?: string | null
          first_order_only?: boolean
          max_uses?: number | null
          min_paise?: number
          per_user_limit?: number | null
          starts_at?: string | null
          title: string
          type: string
          value?: number
        }
        Update: {
          active?: boolean
          cap_paise?: number | null
          code?: string
          detail?: string
          expires_at?: string | null
          first_order_only?: boolean
          max_uses?: number | null
          min_paise?: number
          per_user_limit?: number | null
          starts_at?: string | null
          title?: string
          type?: string
          value?: number
        }
        Relationships: []
      }
      delivery_slots: {
        Row: {
          capacity: number
          cutoff_hour: number
          id: string
          label: string
          note: string | null
          sort: number
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          cutoff_hour: number
          id: string
          label: string
          note?: string | null
          sort?: number
        }
        Update: {
          capacity?: number
          cutoff_hour?: number
          id?: string
          label?: string
          note?: string | null
          sort?: number
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          id: string
          question: string
          sort: number
          topic: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          id?: string
          question: string
          sort?: number
          topic: string
        }
        Update: {
          answer?: string
          id?: string
          question?: string
          sort?: number
          topic?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          data: NonNullable<Json>
          deep_link: string | null
          id: string
          kind: string
          read_at: string | null
          tag: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          data?: NonNullable<Json>
          deep_link?: string | null
          id?: string
          kind: string
          read_at?: string | null
          tag?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: NonNullable<Json>
          deep_link?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          tag?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      order_item_feedback: {
        Row: {
          created_at: string
          liked: boolean
          order_id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          liked: boolean
          order_id: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          liked?: boolean
          order_id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_feedback_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_feedback_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_refunds: {
        Row: {
          amount_paise: number
          created_at: string
          created_by: string | null
          destination: string
          id: string
          order_id: string
          order_item_id: string
          processed_at: string | null
          qty: number
          razorpay_refund_id: string | null
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          created_by?: string | null
          destination: string
          id?: string
          order_id: string
          order_item_id: string
          processed_at?: string | null
          qty: number
          razorpay_refund_id?: string | null
          reason: string
          status?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          created_by?: string | null
          destination?: string
          id?: string
          order_id?: string
          order_item_id?: string
          processed_at?: string | null
          qty?: number
          razorpay_refund_id?: string | null
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_refunds_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          name: string
          order_id: string
          price_paise: number
          product_id: string | null
          qty: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          order_id: string
          price_paise: number
          product_id?: string | null
          qty: number
          unit: string
        }
        Update: {
          id?: string
          name?: string
          order_id?: string
          price_paise?: number
          product_id?: string | null
          qty?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_ratings: {
        Row: {
          comment: string | null
          created_at: string
          order_id: string
          order_rating: number | null
          rider_id: string | null
          rider_rating: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          order_id: string
          order_rating?: number | null
          rider_id?: string | null
          rider_rating?: number | null
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          order_id?: string
          order_rating?: number | null
          rider_id?: string | null
          rider_rating?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_ratings_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_watch: {
        Row: {
          order_id: string
          watched_until: string
        }
        ComputedFields: never
        Insert: {
          order_id: string
          watched_until: string
        }
        Update: {
          order_id?: string
          watched_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_watch_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: NonNullable<Json>
          arrived_notified_at: string | null
          cancel_reason: string | null
          coupon_code: string | null
          delivered_at: string | null
          delivery_fee_waived_paise: number
          delivery_paise: number
          dest_lat: number | null
          dest_lng: number | null
          discount_paise: number
          handling_paise: number
          id: string
          idempotency_key: string | null
          invoice_path: string | null
          is_preorder: boolean
          mrp_total_paise: number
          order_number: number
          payment_method: string
          payment_status: string
          placed_at: string
          promised_by: string | null
          public_id: string
          rain_paise: number
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          razorpay_refund_id: string | null
          refund_error: string | null
          rider_id: string | null
          slot_date: string
          slot_id: string | null
          slot_label: string
          status: string
          status_history: NonNullable<Json>
          subtotal_paise: number
          total_paise: number
          user_id: string
          wallet_paise: number
        }
        ComputedFields: never
        Insert: {
          address: NonNullable<Json>
          arrived_notified_at?: string | null
          cancel_reason?: string | null
          coupon_code?: string | null
          delivered_at?: string | null
          delivery_fee_waived_paise?: number
          delivery_paise?: number
          dest_lat?: number | null
          dest_lng?: number | null
          discount_paise?: number
          handling_paise?: number
          id?: string
          idempotency_key?: string | null
          invoice_path?: string | null
          is_preorder?: boolean
          mrp_total_paise?: number
          order_number?: number
          payment_method: string
          payment_status?: string
          placed_at?: string
          promised_by?: string | null
          public_id?: string
          rain_paise?: number
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_refund_id?: string | null
          refund_error?: string | null
          rider_id?: string | null
          slot_date: string
          slot_id?: string | null
          slot_label: string
          status?: string
          status_history?: NonNullable<Json>
          subtotal_paise: number
          total_paise: number
          user_id: string
          wallet_paise?: number
        }
        Update: {
          address?: NonNullable<Json>
          arrived_notified_at?: string | null
          cancel_reason?: string | null
          coupon_code?: string | null
          delivered_at?: string | null
          delivery_fee_waived_paise?: number
          delivery_paise?: number
          dest_lat?: number | null
          dest_lng?: number | null
          discount_paise?: number
          handling_paise?: number
          id?: string
          idempotency_key?: string | null
          invoice_path?: string | null
          is_preorder?: boolean
          mrp_total_paise?: number
          order_number?: number
          payment_method?: string
          payment_status?: string
          placed_at?: string
          promised_by?: string | null
          public_id?: string
          rain_paise?: number
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_refund_id?: string | null
          refund_error?: string | null
          rider_id?: string | null
          slot_date?: string
          slot_id?: string | null
          slot_label?: string
          status?: string
          status_history?: NonNullable<Json>
          subtotal_paise?: number
          total_paise?: number
          user_id?: string
          wallet_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "delivery_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          category_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          product_id: string
        }
        Update: {
          category_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          art: string | null
          created_at: string
          description: string | null
          discount_pct: number | null
          fresh: boolean
          id: string
          image_paths: string[]
          is_active: boolean
          mrp_paise: number
          name: string
          organic: boolean
          origin: string | null
          pack_label: string | null
          popularity: number
          price_paise: number
          quality: string[]
          rating: number
          review_count: number
          search: unknown
          stock: number
          tags: string[]
          tint: string | null
          unit: string
          variant_group: string | null
          product_json: Json | null
        }
        ComputedFields: "product_json"
        Insert: {
          art?: string | null
          created_at?: string
          description?: string | null
          discount_pct?: never
          fresh?: boolean
          id: string
          image_paths?: string[]
          is_active?: boolean
          mrp_paise: number
          name: string
          organic?: boolean
          origin?: string | null
          pack_label?: string | null
          popularity?: number
          price_paise: number
          quality?: string[]
          rating?: number
          review_count?: number
          search?: never
          stock?: number
          tags?: string[]
          tint?: string | null
          unit: string
          variant_group?: string | null
        }
        Update: {
          art?: string | null
          created_at?: string
          description?: string | null
          discount_pct?: never
          fresh?: boolean
          id?: string
          image_paths?: string[]
          is_active?: boolean
          mrp_paise?: number
          name?: string
          organic?: boolean
          origin?: string | null
          pack_label?: string | null
          popularity?: number
          price_paise?: number
          quality?: string[]
          rating?: number
          review_count?: number
          search?: never
          stock?: number
          tags?: string[]
          tint?: string | null
          unit?: string
          variant_group?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          name: string | null
          notif_prefs: NonNullable<Json>
          onboarded: boolean
          phone: string | null
          push_token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          name?: string | null
          notif_prefs?: NonNullable<Json>
          onboarded?: boolean
          phone?: string | null
          push_token?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          name?: string | null
          notif_prefs?: NonNullable<Json>
          onboarded?: boolean
          phone?: string | null
          push_token?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rain_suggestions: {
        Row: {
          area: string | null
          created_at: string
          id: string
          precipitation_mm: number
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          created_at?: string
          id?: string
          precipitation_mm: number
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          area?: string | null
          created_at?: string
          id?: string
          precipitation_mm?: number
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          author_name: string | null
          body: string | null
          created_at: string
          id: string
          product_id: string
          rating: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body?: string | null
          created_at?: string
          id?: string
          product_id: string
          rating: number
          user_id?: string | null
        }
        Update: {
          author_name?: string | null
          body?: string | null
          created_at?: string
          id?: string
          product_id?: string
          rating?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_locations: {
        Row: {
          id: number
          lat: number
          lng: number
          order_id: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          lat: number
          lng: number
          order_id: string
          recorded_at?: string
        }
        Update: {
          id?: never
          lat?: number
          lng?: number
          order_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_locations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      riders: {
        Row: {
          deliveries: number
          id: string
          name: string
          phone: string | null
          rating: number
          rating_count: number
          user_id: string | null
          vehicle: string | null
        }
        ComputedFields: never
        Insert: {
          deliveries?: number
          id?: string
          name: string
          phone?: string | null
          rating?: number
          rating_count?: number
          user_id?: string | null
          vehicle?: string | null
        }
        Update: {
          deliveries?: number
          id?: string
          name?: string
          phone?: string | null
          rating?: number
          rating_count?: number
          user_id?: string | null
          vehicle?: string | null
        }
        Relationships: []
      }
      service_status: {
        Row: {
          auto_closed: boolean
          auto_rain: boolean
          closes_at: string
          id: boolean
          in_hours: boolean | null
          instant_enabled: boolean
          instant_max_minutes: number
          instant_min_minutes: number
          last_order_at: string
          latitude: number | null
          longitude: number | null
          message: string | null
          mode: string
          opens_at: string
          rain_area: string | null
          rain_delay: string | null
          rain_eta: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          auto_rain?: boolean
          closes_at?: string
          id?: boolean
          in_hours?: boolean | null
          instant_enabled?: boolean
          instant_max_minutes?: number
          instant_min_minutes?: number
          last_order_at?: string
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          mode?: string
          opens_at?: string
          rain_area?: string | null
          rain_delay?: string | null
          rain_eta?: string | null
          updated_at?: string
        }
        Update: {
          auto_closed?: boolean
          auto_rain?: boolean
          closes_at?: string
          id?: boolean
          in_hours?: boolean | null
          instant_enabled?: boolean
          instant_max_minutes?: number
          instant_min_minutes?: number
          last_order_at?: string
          latitude?: number | null
          longitude?: number | null
          message?: string | null
          mode?: string
          opens_at?: string
          rain_area?: string | null
          rain_delay?: string | null
          rain_eta?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          actions: Json | null
          author_id: string | null
          body: string
          created_at: string
          id: string
          order_id: string | null
          sender: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actions?: Json | null
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          order_id?: string | null
          sender: string
          thread_id: string
          user_id: string
        }
        Update: {
          actions?: Json | null
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          order_id?: string | null
          sender?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_threads: {
        Row: {
          assigned_to: string | null
          created_at: string
          id: string
          last_message_at: string
          order_id: string | null
          status: string
          subject: string
          unread_by_staff: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          status?: string
          subject: string
          unread_by_staff?: number
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          status?: string
          subject?: string
          unread_by_staff?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_threads_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount_paise: number
          created_at: string
          id: string
          order_id: string | null
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          id?: string
          order_id?: string | null
          reason: string
          user_id: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          id?: string
          order_id?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      coupons_public: {
        Row: {
          cap_paise: number | null
          code: string | null
          detail: string | null
          expires_at: string | null
          first_order_only: boolean | null
          min_paise: number | null
          starts_at: string | null
          title: string | null
          type: string | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          cap_paise?: number | null
          code?: string | null
          detail?: string | null
          expires_at?: string | null
          first_order_only?: boolean | null
          min_paise?: number | null
          starts_at?: string | null
          title?: string | null
          type?: string | null
          value?: number | null
        }
        Update: {
          cap_paise?: number | null
          code?: string | null
          detail?: string | null
          expires_at?: string | null
          first_order_only?: boolean | null
          min_paise?: number | null
          starts_at?: string | null
          title?: string | null
          type?: string | null
          value?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      advance_order: {
        Args: {
          p_actor?: string
          p_from: string
          p_order: string
          p_rider?: string
          p_to: string
        }
        Returns: Json
      }
      calculate_tenant_flat_matches: {
        Args: { p_tenant_id: string }
        Returns: {
          breakdown: Json
          deal_breakers: string[]
          flat_id: string
          has_deal_breakers: boolean
          match_color: string
          match_reasons: string[]
          match_score: number
          quality_tier: string
          recommendation_priority: number
        }[]
      }
      call_edge_function: { Args: { p_name: string }; Returns: undefined }
      cancel_order_tx: {
        Args: { p_order: string; p_payment_status?: string; p_reason: string }
        Returns: Json
      }
      clear_rain_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      current_agent_id: { Args: Record<PropertyKey, never>; Returns: string }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      days_until_expiry: { Args: { p_agent_id: string }; Returns: number }
      debug_current_user: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          raw_user_meta_data: Json
          role: string
          user_id: string
        }[]
      }
      distance_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      expire_unpaid_orders: { Args: { p_minutes?: number }; Returns: number }
      find_matches_for_tenant: {
        Args: { p_tenant_id: string }
        Returns: {
          bhk_type: number
          community_name: string
          flat_id: string
          flat_no: string
          match_score: number
          rent: number
        }[]
      }
      frequent_bundle: { Args: Record<PropertyKey, never>; Returns: string[] }
      generate_all_matches: {
        Args: Record<PropertyKey, never>
        Returns: {
          cumulative_green_matches: number
          high_matches: number
          low_matches: number
          medium_matches: number
          total_matches_created: number
        }[]
      }
      get_agent_by_phone: { Args: { p_phone: string }; Returns: string }
      get_config_value: { Args: { config_key: string }; Returns: number }
      get_match_statistics: { Args: { p_tenant_id: string }; Returns: Json }
      get_my_agent_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_top_matches: {
        Args: { p_limit?: number; p_tenant_id: string }
        Returns: {
          flat_bhk: number
          flat_id: string
          flat_location: string
          flat_rent: number
          match_score: number
          quality_tier: string
          recommendation_status: string
        }[]
      }
      get_weight: { Args: { criterion_name: string }; Returns: number }
      has_active_subscription: {
        Args: { p_agent_id: string }
        Returns: boolean
      }
      has_delivered_product: {
        Args: { p_product_id: string }
        Returns: boolean
      }
      home_feed: { Args: Record<PropertyKey, never>; Returns: Json }
      internal_setting: { Args: { p_name: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_order_paid: {
        Args: { p_order: string; p_payment_id: string }
        Returns: string
      }
      mark_order_refunded: { Args: { p_payment_id: string }; Returns: number }
      match_flats_by_embedding: {
        Args: {
          match_count?: number
          p_agent_id: string
          p_min_similarity?: number
          query_embedding: string
        }
        Returns: {
          agent_id: string
          amenities: string[]
          available: boolean
          bhk_type: number
          community_name: string
          facing: string
          flat_no: string
          floor: number
          furnishing_type: string
          id: string
          location: string
          notes: string
          rent: number
          sft: number
          similarity: number
        }[]
      }
      match_flats_v2: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          agent_id: string
          amenities: string[]
          available: boolean
          bhk_type: number
          facing: string
          flat_no: string
          floor: number
          furnishing_type: string
          id: string
          location: string
          notes: string
          rent: number
          sft: number
          similarity: number
        }[]
      }
      notify_rain: {
        Args: { p_area: string; p_body: string; p_title: string }
        Returns: number
      }
      place_order: { Args: { p: Json }; Returns: Json }
      product_cards: { Args: { ids: string[] }; Returns: Json }
      product_detail: { Args: { slug: string }; Returns: Json }
      product_json: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["products"]["Row"],
            Database["public"]["Tables"]["products"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      refresh_all_matches_for_tenant: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      refresh_popularity: { Args: Record<PropertyKey, never>; Returns: number }
      refresh_top_matches: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refund_order_item_tx: {
        Args: {
          p_admin: string
          p_item: string
          p_qty: number
          p_reason: string
        }
        Returns: Json
      }
      search_products: {
        Args: {
          category_slug?: string
          in_stock?: boolean
          max_price_paise?: number
          min_discount?: number
          organic?: boolean
          page?: number
          page_size?: number
          q?: string
          sort?: string
        }
        Returns: {
          product: Json
          total_count: number
        }[]
      }
      search_suggestions: {
        Args: { q: string }
        Returns: {
          art: string
          id: string
          name: string
          price_paise: number
          tint: string
          unit: string
        }[]
      }
      set_order_destination: {
        Args: { p_lat: number; p_lng: number; p_order: string }
        Returns: undefined
      }
      sync_service_mode: { Args: Record<PropertyKey, never>; Returns: string }
      update_matching_config: {
        Args: { p_key: string; p_user_id?: string; p_value: number }
        Returns: undefined
      }
      update_rider_checkpoint: {
        Args: { p_lat: number; p_lng: number; p_order: string }
        Returns: Json
      }
      upsert_agent_session: {
        Args: {
          p_agent_id: string
          p_history: Json
          p_last_msg?: string
          p_pagination?: Json
          p_phone: string
        }
        Returns: undefined
      }
      upsert_flat_from_staging: {
        Args: { staging_id: string }
        Returns: {
          flat_id: string
        }[]
      }
      upsert_tenant_from_staging: {
        Args: { staging_id: string }
        Returns: {
          tenant_id: string
        }[]
      }
      wallet_balance: { Args: Record<PropertyKey, never>; Returns: number }
      watch_order: { Args: { p_order: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
