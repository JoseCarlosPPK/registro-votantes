.PHONY: dev

# Arranca las dos APIs en paralelo y las detiene al pulsar Ctrl+C.
dev:
	@echo "Iniciando APIs... Puede parar con Ctrl+C\\n"
	@npm --prefix votos run dev & \
	PID1=$$!; \
	npm --prefix censo run dev & \
	PID2=$$!; \
	trap 'kill $$PID1 $$PID2 2>/dev/null; wait $$PID1 $$PID2 2>/dev/null' INT TERM; \
	wait $$PID1 $$PID2