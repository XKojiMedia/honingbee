import {
  useEffect,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
} from "react";

export interface NavigateOptions {
  to: string;
  replace?: boolean;
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (!to.startsWith("/")) {
    window.location.assign(to);
    return;
  }
  if (options.replace) {
    window.history.replaceState({}, "", to);
  } else {
    window.history.pushState({}, "", to);
  }
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}

type AppLinkProps = {
  href: string;
  to?: string;
} & Pick<
  ComponentPropsWithoutRef<"a">,
  "aria-disabled" | "className" | "onClick" | "tabIndex" | "children"
>;

export function AppLink({ href, to: _to, onClick, children, ...props }: AppLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(href);
  }

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

export function usePathname(): string {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return pathname;
}
