# GDM optional tips

Create a dedicated one-time Stripe Payment Link with customer-chosen pricing. Start in Stripe sandbox. Set the Astro build variable `PUBLIC_GDM_TIP_LINK` to its public buy.stripe.com URL. Without it the local welcome shows the copy with checkout disabled.

Configure Stripe to deliver signed snapshot events for `checkout.session.completed` and `checkout.session.async_payment_succeeded` to the HTTPS path `/api/gdm-support.php`. In the parent of the PHP document root, create a private writable directory named `gdm-support` with a private `config.php` that returns:

```php
<?php
return [
    'webhook_secret' => 'REPLACE_WITH_ENDPOINT_SIGNING_SECRET',
    'payment_link_id' => 'REPLACE_WITH_PLINK_ID',
    'live' => false,
];
```

Keep the private directory outside the release tree and back it up. Each verified positive payment creates one permanent marker there. No Stripe API key is required. Match the link, endpoint secret and mode for the environment. Before release, complete sandbox checkout and check recognition after clearing local browser storage and signing back into the same GDM account. Guest recognition requires the original browser storage. Use a separate private directory/configuration and the live link for production.
