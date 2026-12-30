# Product Design OS 1.3.0

Start with the task someone needs to finish. For a checkout, I want to see whether a customer can fix a rejected payment and continue without losing the order. A screenshot of the success screen does not answer that.

[Open Product Design OS in the public directory](https://skills.hayalows.com/#/specialist/product-design-os) or read the [full skill guide](SKILL.md). The repository folder includes the local checks and reference files. The downloadable Markdown is useful in a chat; it does not run a browser or test a screen for you.

**Try an audit:** *Review this checkout on a phone. Follow one purchase through a payment error and a retry. Show me where the customer loses their place and what you actually tested. Leave the code alone.*

Use the [walkthrough and consistency review](references/comprehensive-interface-review.md) to decide which checks apply. For a quick colour check, run this from the repository root:

```sh
node product-design-os/scripts/ui-lint.mjs contrast '#374151' '#ffffff'
```

That gives you a contrast ratio for one pair of colours. To judge the checkout, you still need to open it and try the flow. If you only have a mockup, report what you can see and leave the retry unverified.

For an audit of an existing site, [Website UX Audit](../website-ux-audit/SKILL.md) works without changing it. For a marketing page whose structure already works but whose visual direction feels generic, use [Design Taste for Frontend](../design-taste-frontend/SKILL.md).
