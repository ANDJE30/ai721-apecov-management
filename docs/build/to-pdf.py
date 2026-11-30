"""Convertit un .docx en PDF avec LibreOffice en mettant à jour la table des matières.

Usage : python3 docs/build/to-pdf.py fichier.docx [sortie.pdf]
"""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import uno
from com.sun.star.beans import PropertyValue


def prop(name, value):
    p = PropertyValue()
    p.Name = name
    p.Value = value
    return p


def main(src: str, dst: str | None = None) -> None:
    src_path = Path(src).resolve()
    dst_path = Path(dst).resolve() if dst else src_path.with_suffix(".pdf")
    port = 2002 + os.getpid() % 500
    with tempfile.TemporaryDirectory(prefix="lo_profile_") as profile:
        env = dict(os.environ, SAL_USE_VCLPLUGIN="svp")
        office = subprocess.Popen(
            [
                "soffice",
                f"-env:UserInstallation={Path(profile).as_uri()}",
                "--headless",
                "--invisible",
                "--nologo",
                "--norestore",
                f"--accept=socket,host=127.0.0.1,port={port};urp;",
            ],
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            local = uno.getComponentContext()
            resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
            ctx = None
            for _ in range(60):
                try:
                    ctx = resolver.resolve(f"uno:socket,host=127.0.0.1,port={port};urp;StarOffice.ComponentContext")
                    break
                except Exception:
                    time.sleep(0.5)
            if ctx is None:
                raise RuntimeError("LibreOffice n'a pas démarré")
            desktop = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
            doc = desktop.loadComponentFromURL(src_path.as_uri(), "_blank", 0, (prop("Hidden", True),))
            indexes = doc.getDocumentIndexes()
            for i in range(indexes.getCount()):
                indexes.getByIndex(i).update()
            doc.refresh()
            # Deux passes : la table des matières elle-même décale la pagination.
            for i in range(indexes.getCount()):
                indexes.getByIndex(i).update()
            doc.storeToURL(dst_path.as_uri(), (prop("FilterName", "writer_pdf_Export"),))
            doc.close(True)
            print(f"PDF écrit : {dst_path}")
        finally:
            try:
                desktop.terminate()  # type: ignore[name-defined]
            except Exception:
                pass
            office.terminate()
            try:
                office.wait(timeout=10)
            except Exception:
                office.kill()


if __name__ == "__main__":
    main(*sys.argv[1:])
