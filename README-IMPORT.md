# Sample CSV Files for Contact Import

This directory contains sample CSV files for testing the contact import feature.

## Files

### 1. `sample-contacts.csv` (Full Format)
Complete sample with all fields:
- email
- firstName
- lastName
- phone
- company
- city
- state
- country
- tags (comma-separated)

**10 contacts** with Indian business data.

### 2. `sample-contacts-minimal.csv` (Minimal Format)
Simple format with only:
- email
- firstName
- lastName

**3 contacts** for quick testing.

### 3. `sample-contacts-phone-only.csv` (Phone Only)
Contacts with phone numbers instead of email:
- phone
- firstName
- lastName
- company

**5 contacts** for testing phone-based imports.

## Usage

1. Go to `/contacts/import` in the app
2. Click "Upload File" or drag and drop one of these CSV files
3. The import wizard will guide you through:
   - Field mapping (auto-mapping should work)
   - Data preview
   - Import execution

## CSV Format Requirements

- **First row must be headers** (column names)
- **Required**: At least one of `email` OR `phone`
- **Optional fields**: firstName, lastName, company, city, state, country, tags
- **Tags**: Comma-separated values (e.g., "customer,vip,newsletter")
- **Encoding**: UTF-8
- **Delimiter**: Comma (,)
- **Quotes**: Optional (handled automatically)

## Example Format

```csv
email,firstName,lastName,phone,company,tags
john@example.com,John,Doe,+919876543210,Acme Inc,customer,vip
jane@example.com,Jane,Smith,,Tech Solutions,customer
```

## Notes

- Empty fields are allowed (leave blank or use empty string)
- Phone numbers should include country code (e.g., +91 for India)
- Tags can be comma-separated in a single column
- The import wizard will validate and show preview before importing

