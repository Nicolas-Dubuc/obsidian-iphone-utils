#!/usr/bin/env python3
"""Tests du helper bundle_iframe, couche cascade, JSON script,
controles lookbehind et degrade, explorateur build.py."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from bundle_iframe import (construire_document_iframe, en_couche_css,
                           json_pour_script, verifier_degrade,
                           verifier_lookbehind)

checks = 0


def ok(cond, label):
    global checks
    checks += 1
    assert cond, label


couche = en_couche_css(".omc button { color: inherit; }")
ok(couche.startswith("@layer omc {\n"), "couche omc ouverte")
ok(couche.rstrip().endswith("}"), "couche omc fermee")

ok(json_pour_script({"a": "</script>&"}) ==
   '{"a": "\\u003c/script\\u003e\\u0026"}',
   "json script chevrons esperluette")
ok("\\u2028" in json_pour_script("x" + chr(0x2028) + "y"),
   "json script separateur ligne")

document = construire_document_iframe(
    "Test", ".local { color: blue; }", "var x = 1;",
    styles_en_couche=".omc { color: red; }",
    controle_lookbehind=True, controle_degrade=True)
ok("@layer omc" in document, "document couche presente")
ok(document.index("@layer omc") < document.index(".local"),
   "couche avant styles locaux hors couche")

document_sans = construire_document_iframe(
    "Test", ".local { color: blue; }", "var x = 1;")
ok("@layer" not in document_sans,
   "sans option, comportement historique")

for fonction, texte, label in [
        (verifier_lookbehind, "a.replace(/(?<!x)y/g, '')",
         "lookbehind refuse"),
        (verifier_degrade, ".a { background: linear-gradient(red); }",
         "degrade refuse")]:
    refuse = False
    try:
        fonction(texte, "test")
    except AssertionError:
        refuse = True
    ok(refuse, label)

print("OK", checks, "checks")
