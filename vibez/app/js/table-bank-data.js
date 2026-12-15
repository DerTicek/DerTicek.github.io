// The film's tables round the table print (tools/table_web/table_sprites.py, pack_tables.py): cells of cw x ch in
// img/props/table-bank.webp (rows: the table's turns, columns: its skirt's flare, as r3.py's shape key; -blur and -sh at
// half size); the ground point (the table's axis on the paper) at (ax, ay) of a cell, the cloth's top hf of a cell above
// it, the hem's radius and the glasses' rims (top) in cloth-top heights.
export const BANK = {"cw": 400, "ch": 340, "rows": 3, "cols": 5, "flare": [-0.25, 0.0, 0.25, 0.5, 0.75], "turns": [0.0, 128.0, 236.0], "ax": 0.5, "ay": 0.751, "hf": 0.3208, "hem": 1.4647, "top": 1.6869};
