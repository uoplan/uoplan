/** What the shared packages use and Hermes lacks. Imported before anything else. */

if (typeof Intl.ListFormat === "undefined") {
  /** "A, B and C", which is all the app needs of it. */
  class ListFormat {
    private readonly last: string;

    constructor(language: string, { type }: Intl.ListFormatOptions = {}) {
      const words = language.startsWith("fr") ? ["et", "ou"] : ["and", "or"];
      this.last = ` ${words[type === "disjunction" ? 1 : 0]} `;
    }

    format(items: Iterable<string>): string {
      const list = [...items];
      const end = list.pop() ?? "";
      return list.length > 0 ? list.join(", ") + this.last + end : end;
    }
  }
  Object.assign(Intl, { ListFormat });
}

Object.hasOwn ??= (object: object, key: PropertyKey) =>
  Object.prototype.hasOwnProperty.call(object, key);

const later: [name: string, make: (copy: unknown[], compare?: never) => unknown[]][] = [
  ["toSorted", (copy, compare) => copy.sort(compare)],
  ["toReversed", (copy) => copy.reverse()],
];
for (const [name, make] of later) {
  if (name in Array.prototype) continue;
  Object.defineProperty(Array.prototype, name, {
    value(this: unknown[], compare?: never) {
      return make(this.slice(), compare);
    },
  });
}
