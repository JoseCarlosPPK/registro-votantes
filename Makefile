.PHONY: dev votos censo

# Arranca ambos servicios en paralelo sin usar '&' en el shell.
dev:
	@$(MAKE) -j2 votos censo

votos:
	@npm --prefix votos run dev

censo:
	@npm --prefix censo run dev