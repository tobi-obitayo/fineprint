const continueBtn = document.querySelector('#continue');
  if (continueBtn) {
continueBtn.addEventListener('click', () => {


    const checkedBoxes = document.querySelectorAll('input[name="todo"]:checked');

    // 2. Convert the NodeList to an array and extract the values

    selectedValues = Array.from(checkedBoxes).map(cb => cb.value);

    if (selectedValues.length === 0) {
      alert('Please select at least one option before continuing.');
      return;
    }

    console.log('Saved to variable:', selectedValues);


    localStorage.setItem('userChoices', JSON.stringify(selectedValues));
  
    window.location.href = '/pastepolicy.html';
})
  }else {
    console.error('Element #continue not found in the DOM');
  }

// Retrieve the data later (even on a different page of your website)
// const storedData = localStorage.getItem('savedHobbies');

// if (storedData) {
//   const choices = JSON.parse(storedData);
//   console.log('Retrieved from storage:', choices);
// }