export const ESTADOS = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];

// LADA por ciudad: las 3 primeras de 2 dígitos (número local de 8), el resto de 3 (local de 7). Siempre suman 10 dígitos
const LADAS_TXT = `55 Ciudad de México
33 Guadalajara
81 Monterrey
449 Aguascalientes
461 Celaya
938 Ciudad del Carmen
834 Ciudad Victoria
987 Cozumel
618 Durango
473 Guanajuato
462 Irapuato
477 León
868 Matamoros
782 Poza Rica
222 Puebla
442 Querétaro
899 Reynosa
464 Salamanca
844 Saltillo
444 San Luis Potosí
472 Silao
833 Tampico
311 Tepic
779 Tizayuca
722 Toluca
871 Torreón
229 Veracruz
325 Acaponeta
633 Agua Prieta
597 Amecameca
732 Arcelia
317 Autlán
958 Bahías de Huatulco
624 Cabo San Lucas
828 Cadereyta
981 Campeche
645 Cananea
998 Cancún
983 Chetumal
614 Chihuahua
756 Chilapa
747 Chilpancingo
877 Ciudad Acuña
648 Ciudad Camargo
613 Ciudad Constitución
639 Ciudad Delicias
341 Ciudad Guzmán
786 Ciudad Hidalgo
656 Ciudad Juárez
831 Ciudad Mante
791 Ciudad Sahagún
312 Colima
271 Córdoba
735 Cuautla
777 Cuernavaca
481 Ciudad Valles
475 Encarnación de Díaz
646 Ensenada
324 Estancia de los López
676 Guadalupe Victoria
622 Guaymas
662 Hermosillo
435 Huetamo
917 Huimanguillo
727 Huitzuco
733 Iguala
721 Ixtapan
228 Xalapa (Jalapa)
463 Jalpa
494 Jerez de García Salinas
734 Jojutla
971 Juchitán
612 La Paz
352 La Piedad
474 Lagos de Moreno
284 Lerdo de Tejada
728 Lerma
354 Los Reyes
632 Magdalena
314 Manzanillo
232 Martínez de la Torre
393 La Barca
669 Mazatlán
999 Mérida
686 Mexicali
922 Minatitlán
754 Mochitlán
826 Montemorelos
443 Morelia
642 Navojoa
631 Nogales
867 Nuevo Laredo
392 Ocotlán
626 Ojinaga
272 Orizaba
771 Pachuca
842 Parras de la Fuente
469 Pénjamo
758 Petatlán
878 Piedras Negras
638 Puerto Peñasco
322 Puerto Vallarta
438 Puruándiro
487 Río Verde
661 Rosarito
861 Sabinas
353 Sahuayo
466 Salvatierra
967 San Cristóbal de las Casas
841 San Fernando
381 San José de Gracia
427 San Juan del Río
415 San Miguel de Allende
891 Santa Rosalía
713 Santiago Tianguistenco
384 Tala
356 Tanhuato
762 Taxco
389 Tecuala
238 Tehuacán
736 Teloloapan
714 Tenancingo
374 Tequila
595 Texcoco
231 Teziutlán
664 Tijuana
757 Tlapa de Comonfort
246 Tlaxcala
773 Tula
775 Tulancingo
783 Tuxpan
287 Tuxtepec
961 Tuxtla Gutiérrez
452 Uruapan
726 Valle de Bravo
993 Villahermosa
436 Zacapu
492 Zacatecas
351 Zamora
755 Zihuatanejo
715 Zitácuaro
591 Zumpango
744 Acapulco
862 Allende
453 Apatzingán
244 Atlixco
767 Ciudad Altamirano
625 Ciudad Cuauhtémoc
644 Ciudad Obregón
921 Coatzacoalcos
667 Culiacán
493 Fresnillo
673 Guamúchil
687 Guasave
615 Guerrero Negro
647 Huatabampo
243 Izúcar de Matamoros
668 Los Mochis
488 Matehuala
866 Monclova
634 Nacozari
636 Nuevo Casas Grandes
951 Oaxaca
627 Parral
294 San Andrés Tuxtla
653 San Luis Río Colorado
323 Santiago Ixcuintla
962 Tapachula
665 Tecate
313 Tecomán
378 Tepatitlán de Morelos
965 Villaflores
451 Zinapécuaro
984 Playa del Carmen`;
const LADAS = LADAS_TXT.split('\n').map(l => { const i = l.indexOf(' '); return [l.slice(0, i), l.slice(i + 1)]; });
export const LADA_MAIN = LADAS.slice(0, 3);
export const LADA_REST = LADAS.slice(3).sort((x, y) => x[1].localeCompare(y[1], 'es'));

export const phoneLen = lada => (lada === 'otra' ? 10 : 10 - lada.length);
export const fmtPhone = (lada, d) => (lada === 'otra' ? `+52 ${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : `+52 ${lada} ${d.slice(0, d.length - 4)} ${d.slice(-4)}`);
