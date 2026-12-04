# HAL Solution

HTML, CSS, JavaScript, and PHP website for HAL Solution. Run `npm ci` and `npm run build:css` before deployment to compile the production stylesheet. Editable articles use the shared PHP renderer. See [CLIENT_FIXES.md](CLIENT_FIXES.md) for the client review changes and validation. Account creation, login, and profile saving require PHP 8.1+ and MySQL/MariaDB; see [ACCOUNT_SETUP.md](ACCOUNT_SETUP.md). Guest pickup requests save to private server storage without the customer database; WhatsApp remains an optional follow-up and outage fallback.

## Hostinger deployment

Connect this repository to a custom PHP/HTML website using **Advanced → Git**. Deploy the `main` branch to `public_html`. Website files, including `index.html` and `images/`, are at the repository root.

Edit the root website files for future changes. The original ZIP files and extracted reference folder are excluded from Git.

## Functionality

Customer sign-in now uses an SMS OTP: verifying a mobile number creates or opens its account. Customers can select scrap, add an address or GPS pin, place a persistent pickup request, and view their orders in the profile. Existing email/password API accounts remain supported. Public Ecosystem links are commented out.

Configure MSG91 SMS OTP before enabling live sign-in; see [PICKUP_SETUP.md](PICKUP_SETUP.md). After saving an order, customers can send its details to the business through a prefilled WhatsApp link and download a private printable receipt. The customer must tap Send in WhatsApp; no paid WhatsApp API is used and no automatic WhatsApp notification is sent.

Change the business phone in the admin panel's Website details section. Public call/WhatsApp links, order sharing and receipts use the saved settings; `business-config.json` supplies the static fallback. The supplied brand image is `images/logo.png`. Business content is sourced from the existing website; see [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md).

Email ownership verification, password-reset delivery and callback delivery still require integration. Enterprise content is sample data. The contact-page location flow still includes a placeholder address; the new booking flow does not fabricate an address.

## Website manager

Open `/admin/` to manage pickup requests, rates and images, complete blog articles, contact details and basic website copy. It uses private server-side file storage and does not require the customer MySQL database. See [ADMIN_MANAGER.md](ADMIN_MANAGER.md) for the simple editing workflow and [ADMIN_SETUP.md](ADMIN_SETUP.md) for hosting setup. Existing admin credentials are unchanged.
