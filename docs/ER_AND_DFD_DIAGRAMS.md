# Entity-Relationship Diagram & Data Flow Diagrams

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  users {
    INT id PK
    VARCHAR full_name
    VARCHAR email UK
    ENUM role
    ENUM verification_status
    INT reminder_interval_days
  }
  donor_profiles {
    INT id PK
    INT user_id FK
    VARCHAR organization_name
    ENUM donor_type
    VARCHAR city
    VARCHAR pin_code
  }
  ngo_profiles {
    INT id PK
    INT user_id FK
    VARCHAR organization_name
    VARCHAR registration_number UK
    DECIMAL service_capacity_kg
    ENUM storage_capability
  }
  food_categories {
    INT id PK
    VARCHAR name UK
    ENUM storage_requirement
    INT default_shelf_life_days
  }
  food_products {
    INT id PK
    INT donor_user_id FK
    INT category_id FK
    VARCHAR product_name
    DECIMAL quantity
    DATE expiry_date
    ENUM expiry_status
  }
  surplus_listings {
    INT id PK
    INT product_id FK
    INT donor_user_id FK
    INT category_id FK
    DECIMAL total_quantity
    DECIMAL available_quantity
    DATETIME collection_deadline
    ENUM listing_status
  }
  donation_centres {
    INT id PK
    VARCHAR centre_name
    VARCHAR city
    VARCHAR pin_code
    TINYINT cold_storage_available
  }
  donation_requests {
    INT id PK
    INT listing_id FK
    INT ngo_user_id FK
    INT donor_user_id FK
    INT donation_centre_id FK
    DECIMAL requested_quantity
    DECIMAL approved_quantity
    ENUM request_status
  }
  redistribution_records {
    INT id PK
    INT request_id FK
    INT listing_id FK
    DECIMAL allocated_quantity
    ENUM current_stage
    DATETIME delivered_at
  }
  expiry_alerts {
    INT id PK
    INT product_id FK
    INT donor_user_id FK
    ENUM alert_level
    INT days_remaining
  }
  notifications {
    INT id PK
    INT user_id FK
    ENUM notification_type
    TINYINT is_read
  }
  admin_activity_logs {
    INT id PK
    INT admin_user_id FK
    VARCHAR action_type
    VARCHAR target_table
  }

  users ||--o| donor_profiles : "1:1"
  users ||--o| ngo_profiles : "1:1"
  users ||--o{ food_products : "1:N owns"
  food_categories ||--o{ food_products : "1:N classifies"
  food_products ||--o{ surplus_listings : "1:N offered in"
  surplus_listings ||--o{ donation_requests : "1:N requested by"
  donation_centres ||--o{ donation_requests : "1:N hub"
  donation_requests ||--o| redistribution_records : "1:1 fulfills"
  food_products ||--o{ expiry_alerts : "1:N generates"
  users ||--o{ notifications : "1:N receives"
  users ||--o{ admin_activity_logs : "1:N logs"
```

## 2. Data Flow Diagram — Level 0 (Context Diagram)

```mermaid
flowchart LR
  Donor([Donor]) -->|Log Products, Publish Surplus, Accept/Reject| System((RePlate: Food Expiry Management and Surplus Redistribution System))
  System -->|Expiry Alerts, NGO Requests, Reports| Donor
  NGO([NGO]) -->|Search Surplus, Request Quantity, Update Delivery| System
  System -->|Smart Matches, Allocation Status, Centres| NGO
  Admin([Administrator]) -->|Verify NGOs, Manage Centres, Run Analytics| System
  System -->|Platform Metrics, Audit Logs, Reports| Admin
```

## 3. Data Flow Diagram — Level 1

```mermaid
flowchart TD
  D([Donor]) -->|1.0 Add/Update Product| P1[1.0 Inventory & Expiry Engine]
  P1 -->|Write| DB_FP[(D1: food_products)]
  P1 -->|Trigger/Scan| DB_EA[(D2: expiry_alerts & notifications)]
  D -->|2.0 Publish Surplus| P2[2.0 Surplus Listing Validation]
  DB_FP -->|Check Non-Expired| P2
  P2 -->|Insert| DB_SL[(D3: surplus_listings)]
  N([NGO]) -->|3.0 Rule-Based Match & Request| P3[3.0 Matching & Request Processor]
  DB_SL -->|Available Qty| P3
  P3 -->|Insert PENDING| DB_DR[(D4: donation_requests)]
  D -->|4.0 Accept Request| P4[4.0 Transactional Allocation]
  P4 -->|FOR UPDATE Deduct| DB_SL
  P4 -->|Create Stage Record| DB_RR[(D5: redistribution_records)]
  A([Admin]) -->|5.0 Verify NGO & Centres| P5[5.0 Governance & Analytics]
  P5 -->|Update/Log| DB_U[(D6: users & donation_centres)]
```
