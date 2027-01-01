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
les fermetures de script et de style, commun.css en couche
cascade @layer omc comme l'explorateur, JSON sur pour script,
assembler le document iframe complet et verifier des interdits
et controles de build en option, lookbehind Safari et degrade.
Ce qui reste au plugin : quels fichiers, quel ordre, quelles
sections, quel titre, quelle racine, quels interdits.
"""
import json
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


def en_couche_css(texte, couche="omc"):
    """commun.css en couche cascade, explorateur build.py.

    Sans la couche, une regle generique partagee ecrase une
    regle locale a classe simple, prouve par simulation
    explorateur, meta citation bordeaux gras perdue. Les
    regles locales hors couche gagnent toujours, quelle que
    soit la specificite. Navigateur sans couches, Safari
    avant 15.4 : le commun est ignore, l'interface locale
    reste intacte. Parent et iframe, meme traitement."""
    return "@layer " + couche + " {\n" + texte.rstrip() + "\n}\n"


def json_pour_script(valeur):
    """JSON sur pour un script embarque, explorateur
    jsonPourScript : chevrons, esperluette et separateurs de
    ligne echappes, un seul passage, les donnees de notes ne
    ferment jamais le script."""
    texte = json.dumps(valeur, ensure_ascii=False)
    return (texte.replace("<", "\\u003c")
            .replace(">", "\\u003e")
            .replace("&", "\\u0026")
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029"))


def verifier_lookbehind(texte, ou):
    """Lookbehind regex incompatible Safari iOS avant 16.4,
    controle prouve du build explorateur."""
    assert "(?<" not in texte, "lookbehind restant dans " + ou


def verifier_degrade(texte, ou):
    """Zero degrade, regle de style tranchee, controle du
    build explorateur sur les styles assembles."""
    assert "gradient" not in texte.lower(), \
        "degrade interdit dans " + ou


def verifier_interdits(texte, interdits, ou):
    for interdit in interdits or []:
        assert interdit.lower() not in texte.lower(), \
            "interdit " + interdit + " dans " + ou


def construire_document_iframe(titre, styles, script,
                               racine_id="omc-racine", langue="fr",
                               interdits=None,
                               styles_en_couche=None, couche="omc",
                               controle_lookbehind=False,
                               controle_degrade=False):
    """Document iframe complet. styles_en_couche, en pratique
    commun.css, est enveloppe en @layer avant les styles
    locaux hors couche, comme l'explorateur. Sans lui,
    comportement historique inchange."""
    morceaux_styles = []
    if styles_en_couche:
        morceaux_styles.append(
            en_couche_css(styles_en_couche, couche).rstrip())
    if styles and styles.strip():
        morceaux_styles.append(styles.strip())
    styles_assembles = "\n\n".join(morceaux_styles)
    document = (
        "<!DOCTYPE html>\n<html lang=\"" + langue + "\">\n<head>\n"
        "<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, "
        "initial-scale=1, viewport-fit=cover\">\n"
        "<title>" + titre + "</title>\n<style>\n"
        + echapper_style(styles_assembles)
        + "\n</style>\n</head>\n<body>\n"
        "<div id=\"" + racine_id + "\"></div>\n<script>\n"
        + echapper_script(script.strip())
        + "\n</script>\n</body>\n</html>\n")
    verifier_interdits(document, interdits, "document iframe")
    if controle_lookbehind:
        verifier_lookbehind(document, "document iframe")
    if controle_degrade:
        verifier_degrade(styles_assembles, "styles iframe")
    return document
