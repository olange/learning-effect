// @variant off:
// @variant on: --noImplicitOverride
// @expect off 0
// @expect on 1
class Store {
  save(): void {}
}
class CachedStore extends Store {
  save(): void {}
}
