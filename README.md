# Techova

A modern e-commerce storefront for mobile phone accessories, built with TanStack Start, React 19, Tailwind CSS v4, and Lovable Cloud (Supabase) for the backend.

Live site: https://techova-mobile-accessories-store-sh.vercel.app/

## Features

-  **Product catalog** with categories, brands, search and filtering
-  **Compatibility checker** — find accessories that fit a specific phone model
-  **Cart & checkout** with order persistence
-  **Authentication** (email/password) — required to buy, add to cart, or use the compatibility checker
-  **User orders** dashboard
-  **Admin panel** for managing products, categories, compatibility mappings, and orders
-  **Light / dark theme**
-  **SSR** via TanStack Start on Cloudflare Workers

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [TanStack Start](https://tanstack.com/start) v1 (React 19, file-based routing, SSR) |
| Build tool | Vite 7 |
| Styling | Tailwind CSS v4 + [shadcn/ui](https://ui.shadcn.com) |
| Data fetching | TanStack Query |
| Backend | Lovable Cloud (Supabase: Postgres + Auth + RLS) |
| Deployment | Cloudflare Workers |
| Package manager | Bun (npm/pnpm also work) |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v20+
- [Bun](https://bun.sh) (recommended) or npm
- [Git](https://git-scm.com)

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd <repo-folder>
```

### 2. Install dependencies

```bash
bun install
# or: npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root (never commit this file — it is covered by `.gitignore`):

```env
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-publishable-anon-key"
VITE_SUPABASE_PROJECT_ID="your-project-id"
SUPABASE_URL="https://your-project-id.supabase.co"
SUPABASE_PUBLISHABLE_KEY="your-publishable-anon-key"
```

> Copy the values from your own Supabase project: **Project Settings → API** in the Supabase dashboard. The server-only `SUPABASE_SERVICE_ROLE_KEY` must also be set in your deployment environment — never put it in the frontend or in any committed file.

### 4. Run the dev server

```bash
bun run dev
# or: npm run dev
```

Open http://localhost:8080 in your browser.

## Available Scripts

| Command | What it does |
|---|---|
| `bun run dev` | Start the local dev server with HMR |
| `bun run build` | Build the production bundle for Cloudflare Workers |
| `bun run start` | Preview the production build locally |
| `bun run lint` | Run ESLint over the codebase |

## Project Structure

```
src/
├── routes/                 # File-based routes (TanStack Router)
│   ├── __root.tsx          # Root layout (html shell, providers)
│   ├── index.tsx           # Homepage
│   ├── products.tsx        # Product listing
│   ├── products.$slug.tsx  # Product detail page
│   ├── cart.tsx            # Shopping cart
│   ├── checkout.tsx        # Checkout flow
│   ├── compatibility.tsx   # Phone compatibility checker
│   ├── orders.tsx          # User order history
│   ├── login.tsx           # Sign in
│   ├── register.tsx        # Sign up
│   └── admin.tsx           # Admin dashboard
├── components/
│   ├── ui/                 # shadcn/ui primitives
│   ├── admin/              # Admin panel sections
│   ├── site-header.tsx
│   ├── site-footer.tsx
│   └── ...
├── lib/
│   ├── auth-context.tsx    # Auth provider + useAuth hook
│   ├── cart-context.tsx    # Cart provider + useCart hook
│   ├── format.ts           # Currency formatting
│   └── utils.ts
├── integrations/supabase/  # Auto-generated Supabase clients/types — do not edit
├── styles.css              # Tailwind v4 + design tokens
├── router.tsx              # Router config
└── start.ts                # TanStack Start instance
supabase/
└── migrations/             # SQL migrations for the database schema
```

## Database

The schema includes:

- `categories`, `products` — catalog
- `phone_brands`, `phone_models`, `product_compatibility` — compatibility mapping
- `profiles`, `user_roles` — user data and admin role
- `orders`, `order_items` — orders

All tables use **Row Level Security**: users can only access their own orders, admins have elevated permissions via the `has_role()` security-definer function.

## Admin Access

To grant a user admin privileges, insert a row into `user_roles` with the user's id and the `admin` role. Admins can manage products, categories, compatibility mappings, and orders at `/admin`.

## Deployment

This project is configured to deploy to **Cloudflare Workers** via the included `wrangler.jsonc`. The hosted version on Lovable redeploys automatically on every change.

To deploy elsewhere, build the project with `bun run build` and serve the output with any Node-compatible host that supports SSR (the Worker entry is at `src/server.ts`).

## License

All rights reserved.
