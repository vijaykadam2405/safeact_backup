Industrial Gate Management System — UI Update Requirements
1. Dashboard Page

The Dashboard page is mostly correct. No major redesign is required. Only improve the alignment, spacing, card sizing, and visual consistency.

Required Dashboard KPI Cards

Show only these dashboard cards:

Vehicles Inside
Show only the number of vehicles currently inside the premises.
Entries Today
Show total inbound vehicle entries for the current day.
Exits Today
Show total outbound vehicle exits for the current day.
Blocked Today
Show number of vehicles blocked today due to blacklist, document issue, verification failure, or security reason.
Verification Required
Show number of vehicles waiting for manual verification.
Remove

Remove this KPI card:

Average TAT
Dashboard Widgets
Gate Activity — Today

This section should show daily vehicle movement activity.

It should display:

Inbound Entries
Outbound Exits
Current Vehicle Movement Status

Use a simple status bar or chart to show entry and exit activity throughout the day.

Verdicts Today

This section should show the verification decision summary.

Show:

Approved Vehicles
Pending Vehicles
Denied Vehicles
Material Flow

This section should show material movement summary.

Show:

Material In
Material Out

This will help the admin quickly understand how much material is entering and leaving the industry premises.

Overstay Watchlist

This section should show only vehicles that have stayed inside the industry boundary for longer than the allowed time.

Show details like:

Vehicle Plate Number
Driver Name
Entry Time
Time Inside
Reason / Status
Action
Documents Expiring

This section should show only vehicle-related expiring documents.

Show:

Vehicle Number Plate
Document Name
Expiry Date
Days Left
Status

Example:

MH12AB1234 | Insurance | 5 days left
MH14CD5678 | PUC | 2 days left
2. Inbound Vehicle Page

The Inbound Vehicle page should follow a clean 4-step process:

Step 1: Capture
Step 2: Identify & Verify
Step 3: Material / Weight
Step 4: Review & Confirm

Remove vehicle entry time, date, and entry type fields from all 4 steps. These values should be captured automatically by the system in the backend, not manually shown repeatedly on every step.

Step 1: Capture

This step is used to capture or upload the vehicle number plate image.

Required UI Elements

Show a live camera feed area.

Inside or below the camera feed, provide these buttons:

Capture Plate
Upload Image
Retake
Expected Flow

When a vehicle arrives at the gate:

The camera feed should show the live vehicle view.
The user clicks Capture Plate.
The system detects the vehicle number plate.
Show the detected plate number.
Show the model confidence score.
The system searches the vehicle in the database.

If the vehicle is found, show:

Vehicle Profile
Driver Profile

If not found, show proper message:

Vehicle not found. Please register or verify manually.
Display After Capture

Show:

Detected Plate Number
Detection Confidence
Vehicle Database Status
Vehicle Profile
Driver Profile

Example:

Detected Plate: MH12AB1234
Confidence: 96.8%
Status: Vehicle Found
Step 2: Identify & Verify

This step is mostly correct. Only improve the alignment, spacing, and card size consistency.

All boxes/cards should have matching height and width wherever possible.

Add Driver Document Verification

Along with vehicle verification, also add driver document verification.

Driver documents can include:

Aadhar Card
PAN Card
Employee ID
Driving Licence
Driver Photo
Other ID Proof

This step should verify:

Vehicle Details
Vehicle Documents
Driver Details
Driver Documents
Blacklist Status
Authorization Status
Step 3: Material / Weight

This step is also mostly correct. Only improve the layout alignment.

All boxes should be properly aligned with equal height and width where possible.

This step should capture simple material and weight details.

Recommended fields:

Material Name
Material Type
Quantity
Unit
Gross Weight
Tare Weight
Net Weight
Weight Slip Number
Weight Slip Upload

Net weight should be auto-calculated:

Net Weight = Gross Weight - Tare Weight
Step 4: Review & Confirm

This is the final confirmation step. It should show all information entered or verified in the previous steps.

The user should be able to re-check everything before final submission.

Show Complete Summary

Display:

Captured Plate Details
Vehicle Profile
Driver Profile
Vehicle Documents
Driver Documents
Material Details
Weight Details
Verification Status
Final Confirmation

After the user clicks Confirm, show a success popup:

Inbound Process Completed Successfully

After successful completion, generate a unique Trip ID and show a detailed receipt.

Example:

Trip ID: INB-20260831-0001
Vehicle: MH12AB1234
Driver: Rajesh Patil
Status: Inbound Completed

The receipt should include:

Trip ID
Vehicle Number
Driver Name
Material Details
Weight Details
Verification Status
Entry Confirmation Time
Authorized By
3. Vehicles Page

The Vehicles page should be simplified.

Remove Top KPI Cards

Remove these top 4 boxes:

Total Inside
Authorized
Overstay
Pending Exit

The page should focus mainly on vehicle records and vehicle registration details.

Vehicle List View

In the vehicle list/table, show the vehicle plate number in a clean horizontal format.

Recommended columns:

Vehicle Plate Number
Vehicle Type
Owner Name
Transporter Name
Capacity
Document Status
Current Status
Action
Add Vehicle Page

The Add Vehicle page should contain only vehicle registration-related information.

Required Vehicle Information
Plate Number
Vehicle Type
Owner Name
Transporter Name
Vehicle Capacity
Registration Number
Registration Date
Vehicle Model
Fuel Type
Chassis Number
Engine Number
Required Vehicle Documents

Allow document upload for:

RC Book / Registration Certificate
PUC Certificate
Insurance
Fitness Certificate
Permit
Tax Document
Other Vehicle Documents
Remove From Add Vehicle Page

Remove:

Units
Operational Status

These are not required during basic vehicle registration.

4. Driver Page

The Driver page is mostly correct. Only one main improvement is needed: add the driver image/photo in the driver profile and listing.

Driver List / Profile

Show:

Driver Photo
Full Name
Contact Number
Driving Licence Number
Licence Validity
Document Status
Availability Status
Action
Add Driver / Register New Driver Page

Required fields:

Full Name
Mobile Number
Alternate Contact Number
Address
Driving Licence Number
Driving Licence Validity
Date of Birth
Blood Group
Emergency Contact
Required Driver Documents

Allow upload for:

Driver Photo
Aadhar Card
PAN Card
Driving Licence Document
Employee ID
Other ID Proof
Unique Driver Number

After successful driver registration, the system should generate a unique driver identification number.

Example:

Driver ID: DRV-000124

This ID will help identify the driver inside the system.

Remove

Remove:

Associated Vehicle Plate

Reason: Any driver can drive any vehicle depending on availability, so the driver should not be permanently linked to one vehicle.

5. Material Page

Remove the separate Material page.

Material details are already captured inside the Inbound and Outbound vehicle process, so a separate Material page is not required for now.

6. Security Page

The Security page should focus on blacklist vehicle management.

Blacklisted Vehicle Table

Show:

Vehicle Plate Number
Reason
Added By
Added Date
Status
Action
Add Blacklist Button

Add a button:

Add Blacklisted Vehicle
Add Blacklist Form Fields
Vehicle Plate Number
Reason for Blacklist
Blacklist Type
Added By
Remarks
Status

Example blacklist reasons:

Document Fraud
Unauthorized Vehicle
Security Issue
Overstay Violation
Repeated Entry Issue
Accident / Damage Case
Other
7. Report Page

Keep the Report page simple.

Show only these report sections:

Daily Summary
Monthly Summary
Yearly Summary

Remove all other unnecessary report sections.

Daily Summary

Should show day-wise vehicle activity.

Monthly Summary

Should show monthly entries, exits, blocked vehicles, and completed trips.

Yearly Summary

Should show yearly operational summary.

8. Audit Log Page

The Audit Log page should show every system activity in an organized way.

Instead of showing all logs randomly, divide them into proper categories.

Recommended Log Categories
Entry Logs
Exit Logs
Inbound Logs
Outbound Logs
Vehicle Added Logs
Driver Added Logs
User Activity Logs
Document Verification Logs
Blocked Vehicle Logs
Security Action Logs

Each log should show:

Date & Time
Action Type
Performed By
Vehicle / Driver / User Reference
Status
Details

Example:

31 Aug 2026, 11:30 AM
Action: Inbound Completed
Vehicle: MH12AB1234
Performed By: Security Guard 01
Status: Success
9. User Page

The User Page is very important and should be accessible only to the Admin.

This page will control user management, roles, and permissions.

Main Purpose

Admin should be able to decide:

Who can access the system
What role each user has
Which pages each user can access
What actions each user can perform
Remove

Remove the right-side System Roles box.

Instead, use that space for better user details, role summary, or permission information.

User Table

Show:

User Name
Email / Mobile
Role
Assigned Gate / Department
Status
Last Login
Action
Add User Page

Required fields:

Full Name
Email Address
Mobile Number
Username
Password / Temporary Password
Role
Assigned Department
Assigned Gate
Account Status
Role Selection

Admin should be able to assign roles like:

Admin
Security Guard
Gate Operator
Weighbridge Operator
Supervisor
Manager
Viewer
Permission Control

Admin should be able to control page access.

Example:

Dashboard Access
Inbound Access
Outbound Access
Vehicle Management Access
Driver Management Access
Security Page Access
Reports Access
Audit Log Access
User Management Access
Action Permissions

Admin should also control what actions the user can perform:

View
Add
Edit
Delete
Approve
Reject
Export
Verify Documents
Generate Gate Pass

This will make the system secure and role-based.

Overall Design Instructions

Use a clean, professional industrial dashboard style.

Follow these UI rules:

Keep all cards properly aligned
Use equal height and width for similar boxes
Avoid unnecessary empty space
Remove repeated information
Keep forms simple and step-by-step
Use clear labels
Use proper spacing between sections
Use status badges for Approved, Pending, Denied, Blocked
Use table layout for records
Use popup confirmation after successful actions
Keep admin-only pages clearly protected