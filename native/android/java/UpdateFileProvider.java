package pl.karlbyte.fluxora;

import androidx.core.content.FileProvider;

/** Osobny dostawca plików dla pobranej aktualizacji, żeby nie mieszać się z udostępnianiem Capacitora. */
public class UpdateFileProvider extends FileProvider {}
