import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { getApiBaseUrl } from "../lib/apiBase";
import { fetchPublicRestaurantMenu } from "../pops/api/menu";
import "./publicMenu.css";

function formatPrice(pkr: number): string {
  return `Rs ${pkr.toLocaleString("en-PK")}`;
}

function resolveImageUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url;
  if (url.startsWith("/")) return `${getApiBaseUrl().replace(/\/$/, "")}${url}`;
  return url;
}

function businessLetter(name: string): string {
  const t = name.trim();
  return t ? t.slice(0, 1).toUpperCase() : "M";
}

export function PublicMenuPage(): JSX.Element {
  const { menuToken = "" } = useParams<{ menuToken: string }>();
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);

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

  const visibleCategories = useMemo(
    () => categories.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0),
    [categories, itemsByCategory],
  );

  useEffect(() => {
    if (visibleCategories.length === 0) return;
    if (!activeCategoryId || !visibleCategories.some((c) => c.id === activeCategoryId)) {
      setActiveCategoryId(visibleCategories[0]?.id ?? null);
    }
  }, [visibleCategories, activeCategoryId]);

  useEffect(() => {
    if (visibleCategories.length === 0) return;
    const nodes = visibleCategories
      .map((c) => document.getElementById(`pm-cat-${c.id}`))
      .filter((n): n is HTMLElement => Boolean(n));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visible[0]?.target.id?.replace(/^pm-cat-/, "");
        if (top) setActiveCategoryId(top);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCategories, menuQuery.dataUpdatedAt]);

  function scrollToCategory(categoryId: string): void {
    setActiveCategoryId(categoryId);
    document.getElementById(`pm-cat-${categoryId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  if (!menuToken.trim()) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Menu not found</h1>
          <p>This QR link is missing a restaurant code.</p>
        </div>
      </div>
    );
  }

  if (menuQuery.isLoading) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Opening menu</h1>
          <p>Loading this restaurant’s dishes…</p>
        </div>
      </div>
    );
  }

  if (menuQuery.isError || !menuQuery.data) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Menu unavailable</h1>
          <p>
            {menuQuery.error instanceof Error
              ? menuQuery.error.message
              : "This restaurant menu could not be loaded."}
          </p>
        </div>
      </div>
    );
  }

  const data = menuQuery.data;

  return (
    <div className="public-menu">
      <header className="public-menu-hero">
        <div className="public-menu-hero-inner">
          <p className="public-menu-kicker">Digital menu · View only</p>
          <h1 className="public-menu-title">{data.restaurantName}</h1>
          <p className="public-menu-sub">
            {data.branchName}. Browse dishes and prices — ordering from this QR is not available.
          </p>
        </div>
      </header>

      {visibleCategories.length > 1 ? (
        <nav className="public-menu-chip-row" aria-label="Menu categories">
          {visibleCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`public-menu-chip${activeCategoryId === category.id ? " is-active" : ""}`}
              onClick={() => scrollToCategory(category.id)}
            >
              {category.name}
            </button>
          ))}
        </nav>
      ) : null}

      <main className="public-menu-main">
        {visibleCategories.length === 0 ? (
          <p className="public-menu-empty">No menu items are published yet.</p>
        ) : (
          visibleCategories.map((category, index) => {
            const catItems = itemsByCategory.get(category.id) ?? [];
            const catImage = resolveImageUrl(category.imageUrl);
            return (
              <section
                key={category.id}
                id={`pm-cat-${category.id}`}
                className="public-menu-section"
                style={{ animationDelay: `${Math.min(index, 6) * 0.04}s` }}
              >
                <div className="public-menu-section-head">
                  {catImage ? <img src={catImage} alt="" /> : null}
                  <h2>{category.name}</h2>
                </div>
                <ul className="public-menu-list">
                  {catItems.map((item) => {
                    const image = resolveImageUrl(item.imageUrl);
                    const variants = (item.variants ?? []).filter((v) => v.isActive !== false);
                    const showVariants = variants.length > 1;
                    return (
                      <li key={item.id} className="public-menu-item">
                        {image ? (
                          <img className="public-menu-item-media" src={image} alt="" />
                        ) : (
                          <div className="public-menu-item-fallback" aria-hidden>
                            {businessLetter(item.name)}
                          </div>
                        )}
                        <div className="public-menu-item-body">
                          <div className="public-menu-item-top">
                            <div className="min-w-0">
                              <p className="public-menu-item-name">{item.name}</p>
                              {item.secondaryName ? (
                                <p className="public-menu-item-secondary" dir="auto">
                                  {item.secondaryName}
                                </p>
                              ) : null}
                            </div>
                            {item.featured ? (
                              <span className="public-menu-featured">Featured</span>
                            ) : null}
                          </div>
                          {showVariants ? (
                            <div className="public-menu-variants">
                              {variants.map((v) => (
                                <span key={v.id ?? `${v.label}-${v.price}`} className="public-menu-variant">
                                  {v.label} · {formatPrice(v.price)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="public-menu-price">{formatPrice(item.price)}</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}

        <p className="public-menu-footer">
          Unique restaurant QR · menu view only · powered for walk-in browsing
        </p>
      </main>
    </div>
  );
}
