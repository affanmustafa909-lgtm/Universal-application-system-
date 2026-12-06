import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { getApiBaseUrl } from "../lib/apiBase";
import { fetchPublicRestaurantMenu } from "../pops/api/menu";

function formatPrice(pkr: number): string {
  return `Rs ${pkr.toLocaleString("en-PK")}`;
}

function resolveImageUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url;
  if (url.startsWith("/")) return `${getApiBaseUrl().replace(/\/$/, "")}${url}`;
  return url;
}

export function PublicMenuPage(): JSX.Element {
  const { menuToken = "" } = useParams<{ menuToken: string }>();
  const menuQuery = useQuery({
    queryKey: ["public-menu", menuToken],
    enabled: Boolean(menuToken.trim()),
    queryFn: () => fetchPublicRestaurantMenu(menuToken),
    staleTime: 30_000,
    retry: 1,
  });

  const categories = menuQuery.data?.categories ?? [];
  const items = menuQuery.data?.items ?? [];

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const list = map.get(item.categoryId) ?? [];
      list.push(item);
      map.set(item.categoryId, list);
    }
    return map;
  }, [items]);

  if (!menuToken.trim()) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Menu not found</h1>
        <p className="mt-2 text-sm text-slate-500">This QR link is missing a restaurant code.</p>
      </div>
    );
  }

  if (menuQuery.isLoading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-slate-500">
        Loading menu…
      </div>
    );
  }

  if (menuQuery.isError || !menuQuery.data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Menu unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">
          {menuQuery.error instanceof Error
            ? menuQuery.error.message
            : "This restaurant menu could not be loaded."}
        </p>
      </div>
    );
  }

  const data = menuQuery.data;

  return (
    <div className="min-h-dvh bg-gradient-to-b from-amber-50 via-white to-slate-50 text-slate-900">
      <header className="border-b border-amber-100/80 bg-white/90 px-4 py-5 backdrop-blur">
        <div className="mx-auto max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
            Digital menu
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {data.restaurantName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data.branchName} · View only
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-8 px-4 py-6 pb-16">
        {categories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            No menu items are published yet.
          </p>
        ) : (
          categories.map((category) => {
            const catItems = itemsByCategory.get(category.id) ?? [];
            if (catItems.length === 0) return null;
            const catImage = resolveImageUrl(category.imageUrl);
            return (
              <section key={category.id} className="space-y-3">
                <div className="flex items-center gap-3">
                  {catImage ? (
                    <img
                      src={catImage}
                      alt=""
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                  ) : null}
                  <h2 className="text-lg font-bold text-slate-900">{category.name}</h2>
                </div>
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {catItems.map((item) => {
                    const image = resolveImageUrl(item.imageUrl);
                    const variants = (item.variants ?? []).filter((v) => v.isActive !== false);
                    const priceLabel =
                      variants.length > 1
                        ? variants.map((v) => `${v.label} ${formatPrice(v.price)}`).join(" · ")
                        : formatPrice(item.price);
                    return (
                      <li key={item.id} className="flex gap-3 px-3 py-3 sm:px-4">
                        {image ? (
                          <img
                            src={image}
                            alt=""
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xs font-bold text-amber-800">
                            {item.name.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">{item.name}</p>
                              {item.secondaryName ? (
                                <p className="truncate text-xs text-slate-500" dir="auto">
                                  {item.secondaryName}
                                </p>
                              ) : null}
                            </div>
                            {item.featured ? (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Featured
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-sm font-medium text-slate-700">{priceLabel}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}

        <p className="text-center text-[11px] text-slate-400">
          Scan shows this restaurant’s menu only. Ordering is not available from this QR.
        </p>
      </main>
    </div>
  );
}
