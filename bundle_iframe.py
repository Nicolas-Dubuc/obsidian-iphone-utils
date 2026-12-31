#!/usr/bin/env python3
"""Bundling generique du document iframe d'un plugin.

Vendoré par sync-shared.py dans scripts/ du plugin, comme les
modules JS et CSS le sont dans src/shared/ : copie epinglee par
SHA, jamais editee dans le plugin. Le build du plugin importe
ce helper depuis scripts/, le repo public du plugin reste
autonome, aucun acces au repo utilitaire au build.

Ce qui est generique : retirer "use strict", extraire une
section entre marqueurs exactement une fois, retirer le bloc
d'export Node d'un module partage au marqueur unique, echapper
les fermetures de script et de style, assembler le document
iframe complet et verifier des interdits de contenu en option.
Ce qui reste au plugin : quels fichiers, quel ordre, quelles
sections, quel titre, quelle racine, quels interdits.
"""
import re


def sans_use_strict(texte):
    return texte.replace('"use strict";\n', "", 1)


def section(texte, debut, fin, nom):
    assert texte.count(debut) == 1, "marqueur absent ou double " + debut
    assert texte.count(fin) == 1, "marqueur absent ou double " + fin
    i = texte.index(debut) + len(debut)
    j = texte.index(fin, i)
    return texte[i:j]


def sans_section(texte, debut, fin):
    assert texte.count(debut) == 1, "marqueur absent ou double " + debut
    assert texte.count(fin) == 1, "marqueur absent ou double " + fin
    i = texte.index(debut)
    j = texte.index(fin, i) + len(fin)
    return texte[:i] + texte[j:]


def retirer_exports_partages(texte, nom):
    texte, n = re.subn(
        r"\n/\* __EXPORTS_PARTAGES__ \*/\nif \(typeof module[^\n]*\n"
        r"  module\.exports = \w+;\n\}\n?$",
        "\n",
        texte,
    )
    assert n == 1, "exports partages introuvables dans " + nom
    assert "__EXPORTS_PARTAGES__" not in texte, nom
    return texte


def echapper_script(texte):
    return texte.replace("</script", "<\\/script")


def echapper_style(texte):
    return texte.replace("</style", "<\\/style")


def verifier_interdits(texte, interdits, ou):
    for interdit in interdits or []:
        assert interdit.lower() not in texte.lower(), \
            "interdit " + interdit + " dans " + ou


def construire_document_iframe(titre, styles, script,
                               racine_id="omc-racine", langue="fr",
                               interdits=None):
    document = (
        "<!DOCTYPE html>\n<html lang=\"" + langue + "\">\n<head>\n"
        "<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, "
        "initial-scale=1, viewport-fit=cover\">\n"
        "<title>" + titre + "</title>\n<style>\n"
        + echapper_style(styles.strip())
        + "\n</style>\n</head>\n<body>\n"
        "<div id=\"" + racine_id + "\"></div>\n<script>\n"
        + echapper_script(script.strip())
        + "\n</script>\n</body>\n</html>\n")
    verifier_interdits(document, interdits, "document iframe")
    return document
