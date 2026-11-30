.PHONY: dev

# Arranca las dos APIs en paralelo, cada una con su propio paquete y node_modules.
dev:
	npm --prefix votos run dev & \
	npm --prefix censo run dev & \
	wait
