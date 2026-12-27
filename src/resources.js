// In the standalone build the same images are embedded as data URLs.
export const art = (name) => window.pelagosResources?.[name] ?? './art/' + name + '.webp'
