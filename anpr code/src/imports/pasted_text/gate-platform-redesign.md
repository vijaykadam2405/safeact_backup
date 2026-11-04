Act as a Senior UI/UX Designer and Product Designer specializing in enterprise dashboards, industrial operations platforms, security systems, and vehicle gate-management software.

I have already designed 22 website pages for an industrial vehicle gate-tracking platform. Carefully review and understand all 22 existing screens before making changes. Treat them as one connected product, not as separate designs.

## Important instruction

For now, work only on UI/UX design and prototyping.

* Do not generate frontend code.
* Do not write React, JavaScript, HTML, or CSS.
* Do not start development or implementation.
* Do not convert the design into code yet.
* The frontend will be developed later using React and JavaScript.
* Design the interface so that it can be implemented cleanly in React later.

## Project understanding

This platform is used at an industrial or company gate to manage vehicle entry and exit.

The system may include workflows such as:

* Number-plate recognition
* Vehicle entry and exit
* Driver and vehicle verification
* Material and weight registration
* Security verification
* Review and approval
* Gate-pass generation
* Vehicle and driver records
* Reports
* Audit logs
* User and security management

Understand the complete project, user roles, navigation, page relationships, and operational workflow from the existing designs before redesigning anything.

## Main objective

Redesign and polish all 22 existing pages into one attractive, professional, consistent, and user-friendly product.

The final design should feel like a modern industrial operations platform—trustworthy, efficient, clean, structured, and easy for security guards and operational staff to use.

Keep the useful content, purpose, and workflow of the existing screens, but improve their visual quality and overall user experience.

## Design approach

Use the existing 22 pages as the foundation. Improve them instead of replacing the complete product with an unrelated design.

Make senior-level design decisions regarding:

* Layout and visual hierarchy
* Content arrangement
* Grid structure
* Alignment
* Spacing and padding
* Typography
* Colour grading
* Icons
* Cards
* Tables
* Forms
* Buttons
* Status badges
* Navigation
* Empty states
* Modals and confirmations
* Responsive behaviour
* Interaction patterns
* Accessibility
* Overall design consistency

Do not make changes randomly. Every design decision should improve readability, usability, speed, clarity, or visual consistency.

## Visual design

Create a professional colour system suitable for an industrial security and gate-management platform.

Use colours meaningfully:

* Green for verified, approved, valid, safe, completed and successful states
* Blue for active navigation, primary information, selected steps and interactive links
* Amber for warnings, pending reviews and expiring documents
* Red only for rejected, expired, blocked, overloaded or critical states
* Neutral colours for backgrounds, borders, inactive elements and secondary actions

Avoid making the interface completely white or off-white. Introduce subtle, controlled colour through:

* Light-tinted section backgrounds
* Status cards
* Icons
* Badges
* Navigation highlights
* Selected states
* Informational panels
* Success and warning sections

Keep the colour palette professional and balanced. Do not make the product overly colourful, flashy, cluttered or visually distracting.

Ensure sufficient contrast between text, backgrounds, buttons and status indicators.

## Typography

Create and apply a consistent typography system across all 22 pages.

Use a modern, clean and highly readable font suitable for an enterprise dashboard. Establish a clear hierarchy for:

* Page titles
* Section headings
* Card headings
* Field labels
* Field values
* Table headers
* Table content
* Buttons
* Navigation items
* Captions
* Helper text
* Status badges
* Important values such as number plates, weights and transaction IDs

Use font size and weight changes only when required by hierarchy. Avoid unnecessary bold text, inconsistent font sizes, poor line heights, awkward letter spacing and tiny labels.

Keep the typography consistent across the complete product.

## Layout and alignment

Create a consistent grid and spacing system.

Properly arrange and align:

* Rows and columns
* Cards and panels
* Labels and values
* Icons and text
* Form fields
* Buttons
* Tables
* Status badges
* Images and assets
* Headers and footers
* Side navigation
* Progress indicators

Parallel columns should have balanced widths and consistent alignment. Related cards should use consistent heights where appropriate.

Remove awkward blank spaces, but do not fill every area with unnecessary content. Maintain enough breathing room to keep the interface clean and comfortable.

Avoid overcrowding, random card sizes, inconsistent gaps and misaligned elements.

## Components and design system

Build a reusable design system that can be applied across all 22 pages and later translated into React components.

Standardize:

* Buttons and button states
* Form inputs
* Dropdowns
* Search fields
* Cards
* Tables
* Navigation items
* Tabs
* Progress steppers
* Status badges
* Alerts
* Tooltips
* Modals
* Confirmation dialogs
* Empty states
* Pagination
* Filters
* Date and time controls
* Profile elements
* Document links
* Image containers

Define consistent component states where relevant:

* Default
* Hover
* Focus
* Active
* Selected
* Disabled
* Loading
* Success
* Warning
* Error

Use consistent border radii, padding, icon sizes, borders, shadows and interaction behaviour.

Keep all components editable and reusable. Do not unnecessarily lock layers or flatten important elements.

## Icons and assets

Review all existing icons and visual assets.

Use clear, meaningful and consistent icons wherever they improve understanding. Do not add decorative icons without a purpose.

Use one consistent icon style throughout the product:

* Same stroke weight
* Similar visual size
* Consistent alignment
* Matching corner and line treatment

Select suitable icons for navigation, vehicles, drivers, materials, security, documents, weight, camera, search, edit, verification, warnings, reports and user actions.

Apply functional colours to icons where necessary while maintaining visual consistency.

Reuse existing images and assets when they are suitable. Improve their placement, crop, scale, spacing and presentation without changing the product’s meaning.

## Forms and data-entry screens

Make forms quick and easy for gate operators to complete.

* Group related fields together.
* Place fields in a logical operational sequence.
* Use clear labels and useful helper text.
* Clearly distinguish required and optional fields.
* Maintain consistent input heights and widths.
* Display validation near the relevant field.
* Use appropriate controls for each data type.
* Avoid asking users to enter the same information repeatedly.
* Make primary and secondary actions visually clear.
* Keep destructive or risky actions clearly separated.

## Tables and data-heavy screens

Improve tables for fast scanning and operational use.

* Use clear column hierarchy.
* Align similar data consistently.
* Apply readable row spacing.
* Use compact status badges.
* Keep important actions easily accessible.
* Prevent unnecessary text wrapping.
* Provide appropriate search, filters, sorting and pagination where useful.
* Use sticky headers or columns only where they meaningfully improve usability.
* Handle long values and missing data cleanly.

Do not overload tables with unnecessary visual decoration.

## Workflow consistency

Review the complete user journey across all 22 screens.

Make sure:

* Navigation remains consistent.
* Page titles follow the same naming style.
* Users always understand their current location.
* Connected pages feel like parts of the same workflow.
* Progress indicators remain consistent.
* Completed, active and upcoming steps are clearly distinguishable.
* Back, Save, Continue, Approve, Confirm, Hold and Cancel actions follow the same visual logic.
* Important actions remain in predictable locations.
* Information already collected is carried forward correctly.
* Final review pages summarize previous steps without forcing users to re-enter information.
* Success and error outcomes are clearly communicated.

Preserve the existing business workflow unless a change is clearly necessary for usability. Do not remove important functionality.

## Prototyping

Create a clickable prototype for the complete website.

Connect relevant screens and interactions, including:

* Sidebar navigation
* Main navigation
* Buttons and links
* Form progression
* Back and Continue actions
* Progress steps
* Edit actions
* Search and filter behaviour
* Table row actions
* Dropdowns
* Tabs
* Modals
* Confirmation dialogs
* Success states
* Warning and error states
* Approval, hold and rejection flows
* Gate-pass completion flow

The prototype should demonstrate realistic user journeys from start to finish. Use sensible transitions and avoid unnecessary animations.

Interactions should feel fast, clear and professional.

## Responsive design

Design primarily for desktop use because the platform will be operated through an industrial gate dashboard.

Also ensure that the layouts can adapt logically to:

* Large desktop screens
* Standard laptop screens
* Tablets where operationally relevant

Avoid layouts that depend completely on fixed positioning or break when content length changes.

Keep future React implementation in mind, but do not write any code.

## Accessibility and usability

Apply accessible design principles:

* Strong text contrast
* Clear focus states
* Readable font sizes
* Large enough click targets
* Labels that do not depend only on colour
* Icons supported by text or tooltips where required
* Clear error messages
* Keyboard-friendly interaction planning
* Consistent button and form behaviour

Design for users who may need to operate the system quickly in a busy security-gate environment.

## Content preservation

Do not randomly add, remove or rewrite project information.

Before changing content:

1. Understand why it exists.
2. Check where it appears in the workflow.
3. Identify whether it is required for operations.
4. Remove or combine it only when it is clearly duplicated or unnecessary.
5. Keep important values, records and security information intact.

If additional information would improve a page, add it only when it is relevant to that page’s purpose and does not duplicate another step unnecessarily.

## Expected final output

After reviewing all 22 pages:

1. Redesign and polish every screen.
2. Apply one consistent visual language.
3. Create a reusable design system.
4. Improve typography, spacing, colour, icons and hierarchy.
5. Resolve alignment and layout inconsistencies.
6. Improve forms, tables, cards, navigation and feedback states.
7. Create a complete clickable prototype.
8. Maintain the existing project workflow and information.
9. Keep all important layers and components editable.
10. Prepare the design for future React and JavaScript implementation.

Do not start coding after completing the design. Stop after the redesigned screens, reusable components and clickable prototype are complete.

The final result should look like a professionally designed, production-ready industrial gate-management platform rather than a collection of disconnected dashboard pages.
