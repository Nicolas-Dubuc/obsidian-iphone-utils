#!/usr/bin/env python3
"""Synchronise src/shared/ avec le repo utilitaire.

Sans --apply : compare les empreintes des modules vendorés avec
la source et échoue si une copie a divergé en silence.
Avec --apply : copie les modules depuis la source et met à jour
le SHA épinglé dans src/shared/VERSION si la source est un dépôt
git. Adoption un plugin à la fois, confirmation au doigt avant le
plugin suivant.
"""
import argparse
import hashlib
import pathlib
import subprocess
import sys

# Modules JS et CSS vendorés dans src/shared/, helper de build
# Python vendoré dans scripts/ : meme copie epinglee par SHA,
# meme anti-divergence, destinations explicites.
MODULES = [("chrome-natif.js", "src/shared/chrome-natif.js"),
           ("icones.js", "src/shared/icones.js"),
           ("filtres.js", "src/shared/filtres.js"),
           ("hote-iframe.js", "src/shared/hote-iframe.js"),
           ("composants.js", "src/shared/composants.js"),
           ("chat.js", "src/shared/chat.js"),
           ("autocomplete.js", "src/shared/autocomplete.js"),
           ("ecriture.js", "src/shared/ecriture.js"),
           ("commun.css", "src/shared/commun.css"),
           ("bundle_iframe.py", "scripts/bundle_iframe.py")]
BASE = pathlib.Path(__file__).resolve().parent.parent


def empreinte(chemin):
    return hashlib.sha256(chemin.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True,
                        help="copie locale de obsidian-iphone-utils")
    parser.add_argument("--apply", action="store_true",
                        help="copier les modules au lieu de seulement comparer")
    args = parser.parse_args()
    source = pathlib.Path(args.source).expanduser()
    divergences = []
    for nom, destination in MODULES:
        distant = source / nom
        local = BASE / destination
        if not distant.exists():
            sys.exit("source introuvable : " + str(distant))
        if not local.exists() or empreinte(distant) != empreinte(local):
            divergences.append(nom)
            if args.apply:
                local.parent.mkdir(parents=True, exist_ok=True)
                local.write_bytes(distant.read_bytes())
                print("copie", nom)
    if divergences and not args.apply:
        print("divergence src/shared :", ", ".join(divergences))
        print("relancer avec --apply pour synchroniser, ou reporter "
              "le changement local dans le repo utilitaire")
        return 1
    if args.apply:
        try:
            sha = subprocess.check_output(
                ["git", "-C", str(source), "rev-parse", "HEAD"],
                text=True).strip()
        except Exception:
            sha = None
        version = BASE / "src" / "shared" / "VERSION"
        lignes = version.read_text().splitlines()
        lignes = [ligne for ligne in lignes if not ligne.startswith("SHA :")]
        lignes.append("SHA : " + (sha or "source locale sans git"))
        version.write_text("\n".join(lignes) + "\n")
        print("VERSION mise a jour", sha or "sans git")
    print("src/shared synchronise" if not divergences or args.apply
          else "divergence")
    return 0


if __name__ == "__main__":
    sys.exit(main())
